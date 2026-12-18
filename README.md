# SAMPAO 3D

Calculadora de costos y gestor de proyectos para impresión 3D. Es una PWA (app web instalable) hecha con HTML, CSS y JavaScript puro: no necesita compilar nada ni instalar dependencias.

**App:** https://elmoraso84.github.io/sampao-3d/

## Qué hace

- **Cotizar:** una o varias piezas por proyecto, cada una con su cantidad. Calcula material (precio y peso del rollo), energía, desgaste de la máquina, riesgo de fallo, mano de obra e insumos por pieza, más costos únicos (diseño, preparación del archivo) y envío.
- **Asistente de diseño:** complejidad, horas × tarifa, revisiones, pruebas de ajuste, licencia (catálogo, estándar, exclusivo) y urgencia.
- **Precio final:** margen sobre precio o recargo sobre costo, descuento por volumen por escalones, descuento adicional, comisión de pago, impuesto opcional y redondeo.
- **Proyectos:** estados Cotizado, En impresión, Entregado y Pagado; pagos parciales y saldo; duplicar; texto de cotización para enviar al cliente.
- **Gastos e Inicio:** ingresos cobrados, gastos, ganancia neta real del mes, lo que falta por cobrar y gráfico de 6 meses.
- **Ajustes:** todos los valores son editables (moneda, tarifas, materiales, impresoras, factores del asistente, impuestos, tema claro u oscuro).
- **Respaldo:** exportar e importar JSON; exportar proyectos y gastos a CSV; importar gastos desde CSV.
- Funciona sin internet y los datos se guardan solo en el teléfono (localStorage).

## Publicar en GitHub Pages

1. En el repositorio: **Settings → Pages**.
2. En *Source* elige **Deploy from a branch**, rama **main**, carpeta **/ (root)** y pulsa **Save**.
3. En uno o dos minutos la app queda en `https://elmoraso84.github.io/sampao-3d/`.

## Instalar en el teléfono

- **iPhone (Safari):** abre el enlace → botón Compartir → **Agregar a pantalla de inicio**.
- **Android (Chrome):** abre el enlace → menú ⋮ → **Instalar app**.

> En iPhone, usa la app desde la pantalla de inicio: Safari puede borrar los datos de sitios que no se abren en varios días, pero las apps instaladas están protegidas. Igual, exporta un respaldo seguido (la app te lo recuerda).

## Publicar cambios

Cada cambio que llega a `main` se publica solo. Si cambias archivos, sube el número de `CACHE` en `sw.js` (por ejemplo `sampao3d-v1.0.1`) para que los teléfonos descarguen la versión nueva; la app mostrará “Hay una actualización”.

## Estructura

```
index.html              estructura y barra inferior
manifest.webmanifest    datos para instalar la app
sw.js                   caché sin conexión
css/                    base (temas), layout, components
js/app.js               arranque, rutas, actualización
js/store.js             datos, localStorage, valores iniciales
js/calc.js              motor de cálculo (funciones puras)
js/design-wizard.js     interfaz del asistente de diseño
js/format.js            moneda, fechas
js/backup.js            exportar / importar
js/ui.js                campos y utilidades de interfaz
js/views/               Inicio, Cotizar, Proyectos, Gastos, Ajustes
icons/                  íconos de la app
tests/                  pruebas del motor de cálculo
```

## Pruebas

Abre `tests/calc.test.html` en el navegador (desde la app publicada: `/sampao-3d/tests/calc.test.html`) o ejecuta `node tests/node-runner.mjs`.

## Fórmulas

- Material = precio del rollo ÷ gramos del rollo × gramos de la pieza × (1 + % desperdicio)
- Energía = W ÷ 1000 × horas × precio kWh
- Desgaste = horas × costo por hora de máquina
- Costo por unidad = (material + energía + desgaste) × (1 + % fallo) + mano de obra + insumos
- Diseño = máx(mínimo, [horas × tarifa × complejidad + revisiones × horas × tarifa + pruebas × costo] × licencia × urgencia)
- Precio = costo ÷ (1 − % margen) sobre la producción; el diseño se suma tal cual; luego descuentos, envío, comisión ÷ (1 − %), impuesto y redondeo.

---

<sub>Desarrollado por Edder Mora</sub>
