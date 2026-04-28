/*
Definiciones de negocio:

Definición de Traslape:
Un traslape ocurre si dos intervalos [inicio, fin) se intersectan.
Regla: si el fin de la Tarea A es igual al inicio de la Tarea B, no hay traslape.

Configuración de Agenda:
Rango diario de 08:00 a 20:00.
Bloques de disponibilidad de 30 minutos.
*/

// Cargar tareas desde localStorage o iniciar vacío
let tareas = JSON.parse(localStorage.getItem('tareas')) || [];

// Variable de control para edición
let editandoId = null;

// Captura de elementos del DOM
const formTarea = document.getElementById("formTarea");
const listaTareas = document.getElementById("listaTareas");
const msg = document.getElementById("msg");
const slots = document.getElementById("slots");

// Función para guardar tareas en localStorage
function guardarEnStorage() {
    localStorage.setItem('tareas', JSON.stringify(tareas));
}

// Función para convertir HH:MM a minutos totales desde 00:00
function horasAMinutos(horaStr) {
    const [h, m] = horaStr.split(":").map(Number);
    return h * 60 + m;
}

// Función para convertir minutos a HH:MM
function minutosAHoras(minutos) {
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    const hh = h < 10 ? "0" + h : h;
    const mm = m < 10 ? "0" + m : m;
    return `${hh}:${mm}`;
}

// Función para renderizar tareas en pantalla
function renderTareas() {
    listaTareas.innerHTML = ""; // Limpiar contenedor

    if (tareas.length === 0) {
        listaTareas.innerHTML = "<p>No hay tareas programadas</p>";
        return;
    }

    tareas.forEach(tarea => {
        const card = document.createElement("div");
        card.classList.add("tarea-card");

        card.innerHTML = `
            <span>${tarea.nombre}</span>
            <div>
                ${tarea.fecha} | ${minutosAHoras(tarea.inicioMin)} - ${minutosAHoras(tarea.finMin)}
                <div class="acciones">
                    <button title="Editar" onclick="prepararEdicion(${tarea.id})">✏️</button>
                    <button title="Eliminar" onclick="eliminarTarea(${tarea.id})">🗑️</button>
                </div>
            </div>
        `;
        listaTareas.appendChild(card);
    });
}

// Render inicial al cargar la página
renderTareas();

// Función que verifica si hay traslape de horarios en la misma fecha
function hayTraslape(nuevaTarea, listaTareasExistentes, idAExcluir = null) {
    for (let tareaExistente of listaTareasExistentes) {
        if (idAExcluir && tareaExistente.id === idAExcluir) continue; // Ignorar la tarea en edición
        if (nuevaTarea.fecha === tareaExistente.fecha) {
            if (nuevaTarea.inicioMin < tareaExistente.finMin &&
                nuevaTarea.finMin > tareaExistente.inicioMin) {
                return true; // Hay traslape
            }
        }
    }
    return false; // No hay traslape
}

// Función que busca horarios disponibles para una fecha y duración específica
function calcularSlotsDisponibles(fecha, duracionSolicitada) {
    const inicioJornada = 480; // 08:00 en minutos
    const finJornada = 1200;   // 20:00 en minutos
    const salto = 30;           // Bloques de 30 minutos

    const sugerencias = [];
    const tareasEnFecha = tareas.filter(t => t.fecha === fecha);

    for (let min = inicioJornada; min + duracionSolicitada <= finJornada; min += salto) {
        const tareaFicticia = {
            inicioMin: min,
            finMin: min + duracionSolicitada,
            fecha: fecha
        };

        if (!hayTraslape(tareaFicticia, tareasEnFecha, editandoId)) {
            sugerencias.push(minutosAHoras(min));
        }

        if (sugerencias.length === 3) break;
    }

    return sugerencias;
}

// Función para setear hora al input cuando se clickea un slot
function setHour(hora) {
    document.getElementById("hora").value = hora;
}

// Función para preparar edición de una tarea
function prepararEdicion(id) {
    const tarea = tareas.find(t => t.id === id);
    if (!tarea) return;

    document.getElementById("nombre").value = tarea.nombre;
    document.getElementById("fecha").value = tarea.fecha;
    document.getElementById("hora").value = minutosAHoras(tarea.inicioMin);
    document.getElementById("duracion").value = tarea.duracionMin;

    document.querySelector("#formTarea button[type='submit']").textContent = "Actualizar Tarea";
    document.getElementById("cancelar").hidden = false;
    editandoId = id;
}

// Listener para cancelar edición
document.getElementById("cancelar").addEventListener("click", function() {
    formTarea.reset();
    this.hidden = true;
    editandoId = null;
    document.querySelector("#formTarea button[type='submit']").textContent = "Guardar Tarea";
    msg.innerHTML = "";
    slots.innerHTML = "";
});

// Función para eliminar tarea
function eliminarTarea(id) {
    tareas = tareas.filter(t => t.id !== id);
    guardarEnStorage();
    renderTareas();
}

// Listener del formulario (crear o actualizar)
formTarea.addEventListener("submit", function(e) {
    e.preventDefault();
    msg.innerHTML = "";
    slots.innerHTML = "";

    const nombre = document.getElementById("nombre").value.trim();
    const fecha = document.getElementById("fecha").value;
    const hora = document.getElementById("hora").value;
    const duracion = parseInt(document.getElementById("duracion").value);

    if (!nombre) {
        msg.innerHTML = "<p class='error'>Error: El nombre de la tarea no puede estar vacío.</p>";
        return;
    }
    if (isNaN(duracion) || duracion < 5 || duracion > 480) {
        msg.innerHTML = "<p class='error'>Error: La duración debe ser entre 5 y 480 minutos.</p>";
        return;
    }

    // Validación opcional: no permitir fechas pasadas
    const hoy = new Date().toISOString().split("T")[0];
    if (fecha < hoy) {
        msg.innerHTML = "<p class='error'>Error: No se puede agendar en una fecha pasada.</p>";
        return;
    }

    const inicioMin = horasAMinutos(hora);
    const finMin = inicioMin + duracion;

    const nuevaTarea = {
        id: editandoId ? editandoId : Date.now(),
        nombre,
        fecha,
        inicioMin,
        duracionMin: duracion,
        finMin
    };

    if (hayTraslape(nuevaTarea, tareas, editandoId)) {
        msg.innerHTML = "<p class='error'>Conflicto de horario: Ya tienes una tarea en este rango.</p>";

        const sugerencias = calcularSlotsDisponibles(fecha, duracion);
        if (sugerencias.length > 0) {
            slots.innerHTML = "Horarios sugeridos: " +
                sugerencias.map(s => `<button type="button" onclick="setHour('${s}')">${s}</button>`).join(' ');
        } else {
            slots.innerHTML = "No hay espacios disponibles para esta duración";
        }
        return;
    } else {
        slots.innerHTML = "";
    }

    if (editandoId) {
        const index = tareas.findIndex(t => t.id === editandoId);
        tareas[index] = nuevaTarea;
        editandoId = null;
        document.getElementById("cancelar").hidden = true;
        document.querySelector("#formTarea button[type='submit']").textContent = "Guardar Tarea";
    } else {
        tareas.push(nuevaTarea);
    }

    guardarEnStorage();
    formTarea.reset();
    renderTareas();
});

