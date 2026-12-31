# Ciclo & Calma

Aplicación web progresiva (**PWA**) en español para registrar **crisis de migraña**, **ciclos menstruales** y **notas diarias**, con el objetivo de visualizar su **relación hormonal**. Funciona **100 % en el navegador**: todos los datos se guardan en `localStorage` y pueden exportarse o importarse mediante archivos **JSON** o **CSV**, sin necesidad de cuentas, servidores ni bases de datos en la nube.

**Abrir la app:** https://jpm70.github.io/Ciclo-Calma/

---

## Características principales

### Seguimiento y análisis hormonal
- **Gráfica alineada al Día 1 de menstruación**: visualiza las crisis desde `-7` hasta `+21` días respecto al inicio del sangrado, superpuesta a curvas orientativas de **estrógenos** y **progesterona**.
- **Clasificación orientativa ICHD-3**: con la ventana oficial del [Día 1 ± 2 días](https://ichd-3.org/appendix/a1-migraine/a1-1-migraine-without-aura/a1-1-1-pure-menstrual-migraine-without-aura/) en los 3 últimos ciclos, distingue entre migraña *menstrual pura*, *relacionada con la menstruación*, *no menstrual* o *datos insuficientes*.
- **Regularidad del ciclo**: calcula media, rango mínimo/máximo y marca intervalos que se desvían más de `±4` días respecto al promedio.
- **Evolución mensual (6 meses)**: barras apiladas comparando crisis en ventana menstrual frente a otros días del ciclo.
- **Contexto hormonal y anticonceptivo**: permite indicar el método habitual (píldora combinada, minipíldora, anillo/parche, DIU hormonal o de cobre, TRH, entre otros) y marcar **sangrados por deprivación**. Con métodos hormonales no se estiman ovulación ni fases.
- **Solo cuentan los periodos registrados**: las previsiones se muestran en el calendario, pero una crisis no se clasifica con un periodo que aún no se ha anotado.

### Control clínico y medicación
- **Eficacia por medicamento**: desglose del porcentaje de alivio completo separado entre ventana menstrual y el resto del ciclo.
- **Aviso de uso de medicación aguda**: alerta mensual configurable (por defecto `10` días/mes) para ayudar a vigilar el riesgo de cefalea por uso excesivo. Cuenta los días en que empezó una crisis medicada.
- **Registro diario breve**: seguimiento de horas de sueño, estrés (`1–5`), hidratación, nivel de flujo, síntomas prodrómicos y notas.
- **Informe para consulta médica**: vista limpia lista para imprimir o guardar como PDF (`3 meses`, `6 meses`, `12 meses` o `Todo`), con resumen ICHD-3, regularidad, eficacia farmacológica y tabla cronológica de crisis.

### Calendario, historial y experiencia de uso
- **Calendario mensual interactivo**: indicadores de sangrado, ventana menstrual, ovulación estimada, crisis y notas diarias con panel lateral de edición rápida.
- **Búsqueda y filtros avanzados**: filtra por tipo (*Crisis*, *Periodos*, *Registros diarios*), texto libre, rango de fechas, fase hormonal, intensidad mínima, aura y medicación.
- **Modo oscuro para fotofobia**: paleta suave de bajo deslumbramiento persistida en `localStorage`.
- **PWA instalable y soporte sin conexión**: manifiesto, iconos y caché local mediante `vite-plugin-pwa`.

### Privacidad y portabilidad
- **Almacenamiento local puro**: sin Firebase, sin analítica externa, sin fuentes de terceros y sin envío de datos de salud. Si se borran los datos del navegador, se pierden: conviene exportar un respaldo.
- **Datos de ejemplo separados**: se retiran solos al guardar el primer registro propio y nunca se mezclan con él.
- **Recuperación**: si un registro guardado está dañado, se conservan los demás y una copia intacta del original.
- **Respaldo JSON portátil (v2, compatible con v1)**: exportación, copia al portapapeles, validación estricta en importación y opciones de **combinar sin duplicados** o **reemplazar todo**.
- **Recordatorio de copia de seguridad**: aviso discreto cuando hay cambios reales pendientes o ha pasado tiempo desde la última exportación.
- **Exportación CSV (UTF-8 con BOM, `;` y coma decimal)**: se abre directamente en Excel en español o Google Sheets, con la fase hormonal calculada para cada crisis.

---

## Tecnologías utilizadas

- **React 19** + **TypeScript**
- **Vite**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Lucide React** (iconografía)
- **vite-plugin-pwa** (manifiesto y Service Worker)
- **Node Test Runner** (`node:test` + `tsx`) para pruebas unitarias

---

## Estructura del proyecto

```text
.
├── public/
│   ├── apple-touch-icon.png
│   ├── icon.svg
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   └── pwa-maskable-512x512.png
├── src/
│   ├── components/
│   │   ├── CalendarioView.tsx      # Vista mensual e inspector de día
│   │   ├── DatosView.tsx           # Exportación/importación JSON/CSV, ajustes y PWA
│   │   ├── EntryModals.tsx         # Modales de crisis, periodo y registro diario
│   │   ├── HormonalChart.tsx       # Gráfica SVG alineada al D1 + curvas hormonales
│   │   ├── InformeView.tsx         # Informe clínico imprimible / PDF
│   │   ├── MonthlyTrendsChart.tsx  # Evolución de crisis en los últimos 6 meses
│   │   ├── PWAInstallButton.tsx    # Botón/guía de instalación PWA y aviso offline
│   │   ├── RegistrosView.tsx       # Historial unificado con búsqueda y filtros
│   │   └── ResumenView.tsx         # Panel principal de correlación hormonal
│   ├── utils/
│   │   ├── dates.ts                # Utilidades de fecha seguras ante zonas horarias
│   │   ├── hormonalAnalysis.ts     # Fases, ICHD-3, regularidad, eficacia y tendencias
│   │   ├── logic.test.ts           # Pruebas unitarias de lógica y validación JSON/CSV
│   │   ├── seedData.ts             # Datos de ejemplo iniciales
│   │   └── storage.ts              # Persistencia localStorage, validación y exportación
│   ├── App.tsx                     # Navegación, tema claro/oscuro y estado global
│   ├── constants.ts                # Catálogos clínicos y valores por defecto
│   ├── index.css                   # Tailwind v4, variante dark y reglas @media print
│   ├── main.tsx                    # Punto de entrada React
│   └── types.ts                    # Tipos TypeScript del dominio
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Inicio rápido en local

### Requisitos
- **Node.js** 20 o superior (recomendado Node 22 LTS)
- **Bun** 1.4 o superior

### Instalación y ejecución

```bash
# 1. Instalar dependencias
bun install

# 2. Arrancar servidor de desarrollo (puerto 3000)
bun run dev
```

Abre `http://localhost:3000` en tu navegador. Al abrir la app por primera vez se cargan datos de ejemplo para explorar las gráficas; pulsa **Empezar con mis datos** para vaciarlos.

### Comandos disponibles

| Comando | Descripción |
| --- | --- |
| `bun run dev` | Inicia el servidor de desarrollo de Vite en el puerto `3000`. |
| `bun run test` | Ejecuta la batería de pruebas unitarias (`src/utils/logic.test.ts`). |
| `bun run lint` | Comprueba tipos con TypeScript (`tsc --noEmit`). |
| `bun run build` | Genera el build de producción en `dist/` (incluyendo PWA). |
| `bun run preview` | Sirve localmente la compilación de producción para verificarla. |
| `bun run clean` | Elimina los artefactos compilados en `dist/`. |

---

## Formato de respaldo JSON

Los archivos exportados usan la versión `2` del esquema (el importador también acepta respaldos de la versión `1` sin `dailyLogs`):

```json
{
  "version": 2,
  "exportedAt": "2026-12-30T12:00:00.000Z",
  "migraines": [
    {
      "id": "mig-1",
      "date": "2026-12-22",
      "startTime": "08:30",
      "durationHours": 11,
      "intensity": 8,
      "aura": false,
      "location": "unilateral_izq",
      "symptoms": ["Fotofobia", "Náuseas"],
      "triggers": ["Estrés"],
      "medication": "Sumatriptán 50 mg",
      "reliefLevel": "completo",
      "notes": "Segundo día de ciclo."
    }
  ],
  "cycles": [
    {
      "id": "cyc-1",
      "startDate": "2026-12-21",
      "endDate": "2026-12-25",
      "flowIntensity": "abundante",
      "isWithdrawalBleeding": false
    }
  ],
  "dailyLogs": [
    {
      "id": "day-1",
      "date": "2026-12-20",
      "sleepHours": 6.5,
      "stressLevel": 4,
      "hydrationOk": true,
      "flowLevel": "manchado",
      "prodromalSymptoms": ["Cansancio intenso"]
    }
  ],
  "settings": {
    "defaultCycleLength": 28,
    "defaultPeriodLength": 5,
    "windowDaysBefore": 2,
    "windowDaysAfter": 2,
    "contraceptiveMethod": "ninguno",
    "medicationWarningDays": 10
  }
}
```

> **Claves de `localStorage` utilizadas:**
> - `ciclo_y_calma_data_v1` — registros, configuración y estado de respaldo.
> - `ciclo_y_calma_recuperacion` — copia del original, solo si hubo registros ilegibles.
> - `ciclo_y_calma_theme` — preferencia de tema (`light` o `dark`).

---

## Instalación como PWA

- **Android / Escritorio (Chrome, Edge):** pulsa el botón **Instalar app** en la barra lateral o en **Datos JSON**.
- **iPhone / iPad (Safari):** abre el menú **Compartir** y selecciona **Añadir a pantalla de inicio**.

Una vez instalada, la interfaz queda disponible incluso sin conexión a internet.

---

## Publicación

Cada cambio en `main` pasa las comprobaciones de tipos y las pruebas, y se publica en GitHub Pages con [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Las rutas son relativas, así que la carpeta `dist/` también funciona en cualquier otro alojamiento estático.

---

## Aviso médico

**Ciclo & Calma** es una herramienta de registro y visualización personal. Las ventanas hormonales, curvas de referencia y la clasificación ICHD-3 mostradas son **orientativas** y **no sustituyen la evaluación, el diagnóstico ni el tratamiento de un profesional médico**.

---

## Licencia

Distribuida bajo la licencia [MIT](./LICENSE).
