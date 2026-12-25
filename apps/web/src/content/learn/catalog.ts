import type { DisciplineDef } from "../../lib/learn/model";

/**
 * Phasorama's map of knowledge (ADR-030): disciplines, their courses, the modules of each course and the units
 * of each module. A unit written as { unit: id } has pages (its definition is in units.ts); every other unit is
 * on the map, marked "soon" (being built now) or "planned". A course or discipline is as available as the
 * best unit inside it, so nothing here can pass for finished before it is.
 */
export const CATALOG: readonly DisciplineDef[] = [
  {
    id: "physics",
    slug: { en: "physics", es: "fisica" },
    title: { en: "Physics", es: "Física" },
    summary: {
      en: "How nature moves, from a falling stone to light and the atom, with every law derived and every model put to the test.",
      es: "Cómo se mueve la naturaleza, de una piedra que cae a la luz y el átomo, con cada ley deducida y cada modelo puesto a prueba.",
    },
    courses: [
      {
        id: "classical-mechanics",
        slug: { en: "classical-mechanics", es: "mecanica-clasica" },
        title: { en: "Classical mechanics", es: "Mecánica clásica" },
        summary: {
          en: "Motion, forces, energy and oscillations: the physics of everything that moves slowly compared with light.",
          es: "Movimiento, fuerzas, energía y oscilaciones: la física de todo lo que se mueve despacio comparado con la luz.",
        },
        intro: {
          en: "Classical mechanics starts with describing motion, explains it with Newton's laws, and finds in energy a shortcut that works where forces get complicated. Two of its modules are open now: oscillations follows a single system, the pendulum, from the definition of a period to the exact solution, and gravitation derives Kepler's three laws of planetary motion from Newton's law of gravitation.",
          es: "La mecánica clásica empieza por describir el movimiento, lo explica con las leyes de Newton y encuentra en la energía un atajo que funciona donde las fuerzas se complican. Dos de sus módulos ya están abiertos: el de oscilaciones sigue un solo sistema, el péndulo, desde la definición de período hasta la solución exacta, y el de gravitación deduce las tres leyes de Kepler del movimiento planetario a partir de la ley de gravitación de Newton.",
        },
        objectives: [
          { en: "Describe motion with position, velocity and acceleration, as numbers and as graphs.", es: "Describir el movimiento con posición, velocidad y aceleración, como números y como gráficas." },
          { en: "Explain motion from forces with Newton's laws, and from energy where that is simpler.", es: "Explicar el movimiento a partir de las fuerzas con las leyes de Newton, y de la energía cuando es más sencillo." },
          { en: "Model oscillations, and know when a linear model is good enough.", es: "Modelar oscilaciones y saber cuándo basta un modelo lineal." },
          { en: "Derive the orbits of planets, comets and satellites from Newton's law of gravitation.", es: "Deducir las órbitas de planetas, cometas y satélites a partir de la ley de gravitación de Newton." },
        ],
        prerequisites: [
          { en: "Algebra and basic trigonometry.", es: "Álgebra y trigonometría básica." },
          { en: "The derivative as a rate of change, at least intuitively.", es: "La derivada como tasa de cambio, al menos de forma intuitiva." },
        ],
        modules: [
          {
            id: "kinematics",
            title: { en: "Kinematics", es: "Cinemática" },
            summary: { en: "Describing motion before explaining it.", es: "Describir el movimiento antes de explicarlo." },
            units: [
              { id: "uniform-motion", title: { en: "Uniform straight-line motion", es: "Movimiento rectilíneo uniforme" }, status: "planned" },
              { id: "uniform-acceleration", title: { en: "Uniformly accelerated motion", es: "Movimiento uniformemente acelerado" }, status: "planned" },
              { id: "projectile-motion", title: { en: "Projectile motion", es: "Movimiento parabólico" }, status: "planned" },
            ],
          },
          {
            id: "dynamics",
            title: { en: "Dynamics", es: "Dinámica" },
            summary: { en: "Why things move as they do: forces and Newton's laws.", es: "Por qué las cosas se mueven como se mueven: fuerzas y leyes de Newton." },
            units: [
              { id: "newtons-laws", title: { en: "Newton's laws", es: "Leyes de Newton" }, status: "planned" },
              { id: "free-body-diagrams", title: { en: "Forces and free-body diagrams", es: "Fuerzas y diagramas de cuerpo libre" }, status: "planned" },
              { id: "newton-applications", title: { en: "Applying Newton's laws", es: "Aplicaciones de las leyes de Newton" }, status: "planned" },
            ],
          },
          {
            id: "work-energy",
            title: { en: "Work and energy", es: "Trabajo y energía" },
            summary: { en: "A conserved quantity that answers questions forces make hard.", es: "Una cantidad que se conserva y responde preguntas que las fuerzas complican." },
            units: [
              { id: "work", title: { en: "Mechanical work", es: "Trabajo mecánico" }, status: "planned" },
              { id: "kinetic-potential-energy", title: { en: "Kinetic and potential energy", es: "Energía cinética y potencial" }, status: "planned" },
              { id: "energy-conservation", title: { en: "Conservation of energy", es: "Conservación de la energía" }, status: "planned" },
            ],
          },
          {
            id: "oscillations",
            title: { en: "Oscillations", es: "Oscilaciones" },
            summary: { en: "Motion that repeats around a stable equilibrium.", es: "Movimiento que se repite alrededor de un equilibrio estable." },
            units: [
              { id: "simple-harmonic-motion", title: { en: "Simple harmonic motion", es: "Movimiento armónico simple" }, status: "planned" },
              { id: "mass-spring", title: { en: "The mass–spring system", es: "El sistema masa-resorte" }, status: "planned" },
              { unit: "simple-pendulum" },
              { id: "damped-oscillations", title: { en: "Damped oscillations", es: "Oscilaciones amortiguadas" }, status: "planned" },
            ],
          },
          {
            id: "gravitation",
            title: { en: "Gravitation", es: "Gravitación" },
            summary: { en: "One law for an apple and for the Moon.", es: "Una sola ley para una manzana y para la Luna." },
            units: [
              { id: "universal-gravitation", title: { en: "Universal gravitation", es: "Gravitación universal" }, status: "planned" },
              { unit: "orbits-and-keplers-laws" },
            ],
          },
        ],
      },
      {
        id: "oscillations-waves",
        slug: { en: "oscillations-and-waves", es: "oscilaciones-y-ondas" },
        title: { en: "Oscillations and waves", es: "Oscilaciones y ondas" },
        summary: { en: "Resonance, coupled oscillators and waves that carry energy without carrying matter.", es: "Resonancia, osciladores acoplados y ondas que transportan energía sin transportar materia." },
        modules: [
          {
            id: "driven",
            title: { en: "Driven oscillations", es: "Oscilaciones forzadas" },
            units: [{ unit: "resonance" }],
          },
          {
            id: "waves",
            title: { en: "Mechanical waves", es: "Ondas mecánicas" },
            units: [
              { id: "coupled-oscillators", title: { en: "Coupled oscillators", es: "Osciladores acoplados" }, status: "planned" },
              { id: "waves-on-a-string", title: { en: "Waves on a string", es: "Ondas en una cuerda" }, status: "planned" },
            ],
          },
        ],
      },
      {
        id: "thermodynamics",
        slug: { en: "thermodynamics", es: "termodinamica" },
        title: { en: "Thermodynamics", es: "Termodinámica" },
        summary: { en: "Heat, work and why some processes only run one way.", es: "Calor, trabajo y por qué algunos procesos solo ocurren en un sentido." },
        modules: [],
      },
      {
        id: "electromagnetism",
        slug: { en: "electromagnetism", es: "electromagnetismo" },
        title: { en: "Electromagnetism", es: "Electromagnetismo" },
        summary: { en: "Charges, currents and fields, up to Maxwell's equations.", es: "Cargas, corrientes y campos, hasta las ecuaciones de Maxwell." },
        modules: [],
      },
      {
        id: "optics",
        slug: { en: "optics", es: "optica" },
        title: { en: "Optics", es: "Óptica" },
        summary: { en: "Light as rays and as waves: lenses, interference and diffraction.", es: "La luz como rayos y como ondas: lentes, interferencia y difracción." },
        modules: [],
      },
      {
        id: "modern-physics",
        slug: { en: "modern-physics", es: "fisica-moderna" },
        title: { en: "Modern physics", es: "Física moderna" },
        summary: { en: "The experiments that broke classical physics, and what replaced it.", es: "Los experimentos que rompieron la física clásica y lo que la reemplazó." },
        modules: [],
      },
      {
        id: "quantum-mechanics",
        slug: { en: "quantum-mechanics", es: "mecanica-cuantica" },
        title: { en: "Quantum mechanics", es: "Mecánica cuántica" },
        summary: { en: "Wave functions, the Schrödinger equation and their strange consequences.", es: "Funciones de onda, la ecuación de Schrödinger y sus extrañas consecuencias." },
        modules: [],
      },
      {
        id: "relativity",
        slug: { en: "relativity", es: "relatividad" },
        title: { en: "Relativity", es: "Relatividad" },
        summary: { en: "Space, time and motion near the speed of light.", es: "Espacio, tiempo y movimiento cerca de la velocidad de la luz." },
        modules: [],
      },
    ],
  },
  {
    id: "mathematics",
    slug: { en: "mathematics", es: "matematicas" },
    title: { en: "Mathematics", es: "Matemáticas" },
    summary: {
      en: "The language every model is written in, learned by watching each idea move.",
      es: "El lenguaje en que se escribe cada modelo, aprendido viendo moverse cada idea.",
    },
    courses: [
      {
        id: "algebra",
        slug: { en: "algebra-and-foundations", es: "algebra-y-fundamentos" },
        title: { en: "Algebra and foundations", es: "Álgebra y fundamentos matemáticos" },
        summary: { en: "Numbers, expressions, functions, equations, exponentials and logarithms.", es: "Números, expresiones, funciones, ecuaciones, exponenciales y logaritmos." },
        modules: [],
      },
      {
        id: "trigonometry",
        slug: { en: "trigonometry", es: "trigonometria" },
        title: { en: "Trigonometry", es: "Trigonometría" },
        summary: { en: "Angles, radians and the functions of everything that turns or repeats.", es: "Ángulos, radianes y las funciones de todo lo que gira o se repite." },
        modules: [],
      },
      {
        id: "differential-calculus",
        slug: { en: "differential-calculus", es: "calculo-diferencial" },
        title: { en: "Differential calculus", es: "Cálculo diferencial" },
        summary: {
          en: "Limits, derivatives and what they tell about a function, up to approximating it with polynomials.",
          es: "Límites, derivadas y lo que dicen de una función, hasta aproximarla con polinomios.",
        },
        intro: {
          en: "Differential calculus studies how things change: the derivative measures it, and a function's derivatives at one point turn out to know almost everything about it nearby. The course's last module, open now, uses exactly that to build Taylor polynomials.",
          es: "El cálculo diferencial estudia cómo cambian las cosas: la derivada lo mide, y las derivadas de una función en un punto resultan saber casi todo de ella alrededor. El último módulo del curso, ya abierto, usa justo eso para construir los polinomios de Taylor.",
        },
        objectives: [
          { en: "Compute and interpret limits and derivatives.", es: "Calcular e interpretar límites y derivadas." },
          { en: "Use derivatives to study and approximate functions.", es: "Usar las derivadas para estudiar y aproximar funciones." },
          { en: "Bound the error of an approximation instead of trusting it blindly.", es: "Acotar el error de una aproximación en vez de confiar en ella a ciegas." },
        ],
        prerequisites: [
          { en: "Algebra and functions: polynomials, exponentials, logarithms, sine and cosine.", es: "Álgebra y funciones: polinomios, exponenciales, logaritmos, seno y coseno." },
        ],
        modules: [
          {
            id: "limits",
            title: { en: "Limits and continuity", es: "Límites y continuidad" },
            units: [
              { id: "limits", title: { en: "Limits", es: "Límites" }, status: "planned" },
              { id: "continuity", title: { en: "Continuity", es: "Continuidad" }, status: "planned" },
            ],
          },
          {
            id: "derivative",
            title: { en: "The derivative", es: "La derivada" },
            units: [
              { id: "derivative", title: { en: "The derivative as a rate of change", es: "La derivada como tasa de cambio" }, status: "planned" },
              { id: "differentiation-rules", title: { en: "Rules of differentiation", es: "Reglas de derivación" }, status: "planned" },
              { id: "higher-derivatives", title: { en: "Higher derivatives", es: "Derivadas de orden superior" }, status: "planned" },
            ],
          },
          {
            id: "derivative-applications",
            title: { en: "Applications of the derivative", es: "Aplicaciones de la derivada" },
            units: [
              { id: "optimization", title: { en: "Maxima and minima", es: "Máximos y mínimos" }, status: "planned" },
              { id: "linear-approximation", title: { en: "Linear approximation", es: "Aproximación lineal" }, status: "planned" },
            ],
          },
          {
            id: "approximation",
            title: { en: "Approximating functions", es: "Aproximación de funciones" },
            summary: { en: "Replacing a function by a polynomial, and knowing how wrong that is.", es: "Reemplazar una función por un polinomio y saber cuánto se equivoca." },
            units: [
              { unit: "taylor-polynomials" },
              { id: "power-series", title: { en: "Power series", es: "Series de potencias" }, status: "planned" },
            ],
          },
        ],
      },
      {
        id: "integral-calculus",
        slug: { en: "integral-calculus", es: "calculo-integral" },
        title: { en: "Integral calculus", es: "Cálculo integral" },
        summary: { en: "Areas, accumulation and the fundamental theorem, with numerical integration.", es: "Áreas, acumulación y el teorema fundamental, con integración numérica." },
        modules: [
          {
            id: "definite-integral",
            title: { en: "The definite integral", es: "La integral definida" },
            units: [{ unit: "riemann-sums" }],
          },
        ],
      },
      {
        id: "multivariable-calculus",
        slug: { en: "multivariable-calculus", es: "calculo-multivariable" },
        title: { en: "Multivariable calculus", es: "Cálculo multivariable" },
        summary: { en: "Partial derivatives, gradients, multiple integrals and vector fields.", es: "Derivadas parciales, gradientes, integrales múltiples y campos vectoriales." },
        modules: [],
      },
      {
        id: "ode",
        slug: { en: "ordinary-differential-equations", es: "ecuaciones-diferenciales-ordinarias" },
        title: { en: "Ordinary differential equations", es: "Ecuaciones diferenciales ordinarias" },
        summary: { en: "Equations whose unknown is a motion: first order, second order and linear systems.", es: "Ecuaciones cuya incógnita es un movimiento: primer orden, segundo orden y sistemas lineales." },
        intro: {
          en: "A differential equation gives the rule for how something changes, and asks for the motion that follows it. The course's linear-systems module, open now, starts with the case that underlies all the others: two quantities that drive each other's rates, u̇ = Au, solved completely and drawn as pictures in a plane.",
          es: "Una ecuación diferencial da la regla de cómo cambia algo y pide el movimiento que la sigue. El módulo de sistemas lineales del curso, ya abierto, empieza por el caso que está debajo de todos los demás: dos cantidades que se impulsan entre sí, u̇ = Au, resuelto por completo y dibujado como figuras en un plano.",
        },
        objectives: [
          { en: "Turn a model into a system of first-order equations and read its phase plane.", es: "Convertir un modelo en un sistema de ecuaciones de primer orden y leer su plano de fase." },
          { en: "Solve linear systems with eigenvalues and eigenvectors, real or complex.", es: "Resolver sistemas lineales con valores y vectores propios, reales o complejos." },
          { en: "Predict the long-run behavior without solving, from the trace and the determinant.", es: "Predecir el comportamiento a largo plazo sin resolver, con la traza y el determinante." },
        ],
        prerequisites: [
          { en: "Derivatives, and exponentials e^{λt}.", es: "Derivadas, y exponenciales e^{λt}." },
          { en: "2×2 matrices and determinants; complex numbers.", es: "Matrices 2×2 y determinantes; números complejos." },
        ],
        modules: [
          {
            id: "linear-systems",
            title: { en: "Linear systems", es: "Sistemas lineales" },
            units: [{ unit: "linear-systems-plane" }],
          },
        ],
      },
      {
        id: "dynamical-systems",
        slug: { en: "dynamical-systems", es: "sistemas-dinamicos" },
        title: { en: "Dynamical systems", es: "Sistemas dinámicos" },
        summary: { en: "Phase portraits, equilibria and stability: reading a system's future without solving it.", es: "Retratos de fase, equilibrios y estabilidad: leer el futuro de un sistema sin resolverlo." },
        modules: [
          {
            id: "stability",
            title: { en: "Equilibria and stability", es: "Equilibrios y estabilidad" },
            summary: { en: "Where a system can rest, and what the matrix of derivatives says about it.", es: "Dónde puede reposar un sistema y qué dice de ello la matriz de derivadas." },
            units: [{ unit: "equilibria-and-linearization" }],
          },
        ],
      },
      {
        id: "linear-algebra",
        slug: { en: "linear-algebra", es: "algebra-lineal" },
        title: { en: "Linear algebra", es: "Álgebra lineal" },
        summary: { en: "Vectors, matrices as transformations, determinants and eigenvalues.", es: "Vectores, matrices como transformaciones, determinantes y valores propios." },
        modules: [
          {
            id: "matrices",
            title: { en: "Matrices", es: "Matrices" },
            units: [{ unit: "linear-maps" }],
          },
        ],
      },
      {
        id: "probability",
        slug: { en: "probability-and-statistics", es: "probabilidad-y-estadistica" },
        title: { en: "Probability and statistics", es: "Probabilidad y estadística" },
        summary: { en: "Chance, random variables, distributions and inference.", es: "Azar, variables aleatorias, distribuciones e inferencia." },
        modules: [],
      },
      {
        id: "numerical-methods",
        slug: { en: "numerical-methods", es: "metodos-numericos" },
        title: { en: "Numerical methods", es: "Métodos numéricos" },
        summary: { en: "How a computer solves what has no formula, and how to trust its answer.", es: "Cómo resuelve un computador lo que no tiene fórmula, y cómo confiar en su respuesta." },
        modules: [],
      },
      {
        id: "analysis",
        slug: { en: "mathematical-analysis", es: "analisis-matematico" },
        title: { en: "Mathematical analysis", es: "Análisis matemático" },
        summary: { en: "The rigorous foundations of calculus: sequences, series and convergence.", es: "Los fundamentos rigurosos del cálculo: sucesiones, series y convergencia." },
        modules: [],
      },
    ],
  },
  {
    id: "complex-systems",
    slug: { en: "complex-systems", es: "sistemas-complejos" },
    title: { en: "Complex systems", es: "Sistemas complejos" },
    summary: {
      en: "Simple rules, complicated behavior: nonlinear dynamics, chaos, networks and agents.",
      es: "Reglas simples, comportamientos complicados: dinámica no lineal, caos, redes y agentes.",
    },
    courses: [
      {
        id: "nonlinear-dynamics",
        slug: { en: "nonlinear-dynamics", es: "dinamica-no-lineal" },
        title: { en: "Nonlinear dynamical systems", es: "Sistemas dinámicos no lineales" },
        summary: { en: "Behavior no linear system can have: limit cycles, multiple equilibria, relaxation oscillations.", es: "Comportamientos que ningún sistema lineal puede tener: ciclos límite, varios equilibrios, oscilaciones de relajación." },
        intro: {
          en: "A linear system can only grow, decay or repeat at any size; a nonlinear one can choose. The course opens with the oscillator that settles on one swing of its own, whatever its start: the Van der Pol oscillator and its limit cycle, worked out by energy, by averaging and, when its friction is strong, by the slow-and-fast picture of relaxation oscillations.",
          es: "Un sistema lineal solo puede crecer, decaer o repetirse a cualquier tamaño; uno no lineal puede elegir. El curso empieza con el oscilador que se asienta en una oscilación propia, sea cual sea su inicio: el oscilador de Van der Pol y su ciclo límite, resueltos con la energía, con el promedio y, cuando su rozamiento es fuerte, con la imagen lenta y rápida de las oscilaciones de relajación.",
        },
        objectives: [
          { en: "Recognize behavior that only nonlinear systems have, such as an isolated closed orbit.", es: "Reconocer comportamientos que solo tienen los sistemas no lineales, como una órbita cerrada aislada." },
          { en: "Decide the local picture near an equilibrium from its linearization.", es: "Decidir el dibujo local cerca de un equilibrio a partir de su linealización." },
          { en: "Estimate amplitudes and periods with energy balance and averaging, and check them against a simulation.", es: "Estimar amplitudes y periodos con el balance de energía y el promedio, y comprobarlos con una simulación." },
        ],
        prerequisites: [
          { en: "The phase plane and linear systems in the plane.", es: "El plano de fase y los sistemas lineales en el plano." },
          { en: "Derivatives and integrals of elementary functions.", es: "Derivadas e integrales de funciones elementales." },
        ],
        modules: [
          {
            id: "limit-cycles",
            title: { en: "Limit cycles", es: "Ciclos límite" },
            units: [{ unit: "van-der-pol" }],
          },
        ],
      },
      {
        id: "chaos",
        slug: { en: "chaos-theory", es: "teoria-del-caos" },
        title: { en: "Chaos theory", es: "Teoría del caos" },
        summary: {
          en: "Deterministic systems whose future cannot be predicted for long, and how to measure that.",
          es: "Sistemas deterministas cuyo futuro no se puede predecir por mucho tiempo, y cómo medirlo.",
        },
        intro: {
          en: "Chaos is not randomness: it is a deterministic system that amplifies every small difference until prediction becomes impossible. The course opens with the system where it was discovered, the Lorenz equations, and measures exactly how fast predictions die.",
          es: "El caos no es azar: es un sistema determinista que amplifica cada pequeña diferencia hasta volver imposible la predicción. El curso empieza con el sistema donde se descubrió, las ecuaciones de Lorenz, y mide exactamente a qué velocidad mueren las predicciones.",
        },
        objectives: [
          { en: "Find the equilibria of a nonlinear system and decide their stability.", es: "Encontrar los equilibrios de un sistema no lineal y decidir su estabilidad." },
          { en: "Recognize sensitive dependence on initial conditions and measure it.", es: "Reconocer la dependencia sensible de las condiciones iniciales y medirla." },
          { en: "Estimate a prediction horizon from a growth rate.", es: "Estimar un horizonte de predicción a partir de una tasa de crecimiento." },
        ],
        prerequisites: [
          { en: "Systems of differential equations, at least as rules for a velocity.", es: "Sistemas de ecuaciones diferenciales, al menos como reglas para una velocidad." },
          { en: "Eigenvalues of a 3×3 matrix (computed for you when needed).", es: "Valores propios de una matriz 3×3 (calculados por ti cuando haga falta)." },
        ],
        modules: [
          {
            id: "continuous-chaos",
            title: { en: "Chaos in continuous systems", es: "Caos en sistemas continuos" },
            summary: { en: "Flows in three dimensions that never settle and never repeat.", es: "Flujos en tres dimensiones que nunca se asientan ni se repiten." },
            units: [{ unit: "lorenz-attractor" }],
          },
          {
            id: "maps",
            title: { en: "Maps and routes to chaos", es: "Mapas y rutas al caos" },
            summary: { en: "Rules applied once a step, whose iterates settle, cycle or never repeat.", es: "Reglas aplicadas una vez por paso, cuyos iterados se asientan, se repiten en ciclo o nunca se repiten." },
            units: [{ unit: "logistic-map" }],
          },
        ],
      },
      {
        id: "bifurcations",
        slug: { en: "stability-and-bifurcations", es: "estabilidad-y-bifurcaciones" },
        title: { en: "Stability and bifurcations", es: "Estabilidad y bifurcaciones" },
        summary: { en: "How turning one knob changes a system's whole behavior at once.", es: "Cómo girar una sola perilla cambia de golpe todo el comportamiento de un sistema." },
        modules: [],
      },
      {
        id: "multi-agent",
        slug: { en: "multi-agent-systems", es: "sistemas-multiagente" },
        title: { en: "Multi-agent systems", es: "Sistemas multiagente" },
        summary: { en: "Many interacting decision-makers, and the order or disorder they create.", es: "Muchos agentes que deciden e interactúan, y el orden o desorden que crean." },
        modules: [],
      },
      {
        id: "cellular-automata",
        slug: { en: "cellular-automata", es: "automatas-celulares" },
        title: { en: "Cellular automata", es: "Autómatas celulares" },
        summary: { en: "Grids of cells with local rules and surprisingly rich global patterns.", es: "Rejillas de celdas con reglas locales y patrones globales sorprendentemente ricos." },
        modules: [],
      },
      {
        id: "networks",
        slug: { en: "complex-networks", es: "redes-complejas" },
        title: { en: "Complex networks", es: "Redes complejas" },
        summary: { en: "The structure of connections, and how it shapes spreading and robustness.", es: "La estructura de las conexiones y cómo determina la propagación y la robustez." },
        modules: [],
      },
      {
        id: "agent-based",
        slug: { en: "agent-based-models", es: "modelos-basados-en-agentes" },
        title: { en: "Agent-based models", es: "Modelos basados en agentes" },
        summary: { en: "Simulating individuals to understand populations.", es: "Simular individuos para entender poblaciones." },
        modules: [],
      },
      {
        id: "stochastic",
        slug: { en: "stochastic-systems", es: "sistemas-estocasticos" },
        title: { en: "Stochastic systems", es: "Sistemas estocásticos" },
        summary: { en: "Random walks, Brownian motion and dynamics with noise.", es: "Caminatas aleatorias, movimiento browniano y dinámica con ruido." },
        modules: [],
      },
    ],
  },
  {
    id: "biophysics",
    slug: { en: "biophysics-and-mathematical-biology", es: "biofisica-y-biologia-matematica" },
    title: { en: "Biophysics and mathematical biology", es: "Biofísica y biología matemática" },
    summary: {
      en: "Populations, epidemics, ecosystems and drugs in the body, described with the same equations as physics.",
      es: "Poblaciones, epidemias, ecosistemas y fármacos en el cuerpo, descritos con las mismas ecuaciones que la física.",
    },
    courses: [
      {
        id: "population-dynamics",
        slug: { en: "population-dynamics", es: "dinamica-de-poblaciones" },
        title: { en: "Population dynamics", es: "Dinámica de poblaciones" },
        summary: { en: "Exponential and logistic growth, and populations with structure.", es: "Crecimiento exponencial y logístico, y poblaciones con estructura." },
        modules: [],
      },
      {
        id: "epidemiology",
        slug: { en: "epidemiological-models", es: "modelos-epidemiologicos" },
        title: { en: "Epidemiological models", es: "Modelos epidemiológicos" },
        summary: { en: "SIR and its relatives: R₀, herd immunity and the final size of an epidemic.", es: "El SIR y sus parientes: R₀, inmunidad de rebaño y el tamaño final de una epidemia." },
        modules: [
          {
            id: "compartments",
            title: { en: "Compartmental models", es: "Modelos de compartimentos" },
            units: [{ unit: "sir" }],
          },
        ],
      },
      {
        id: "mathematical-ecology",
        slug: { en: "mathematical-ecology", es: "ecologia-matematica" },
        title: { en: "Mathematical ecology", es: "Ecología matemática" },
        summary: { en: "Ecosystems as dynamical systems.", es: "Los ecosistemas como sistemas dinámicos." },
        modules: [],
      },
      {
        id: "species-interactions",
        slug: { en: "species-interactions", es: "interacciones-entre-especies" },
        title: { en: "Species interactions", es: "Interacciones entre especies" },
        summary: { en: "Predation, competition and mutualism, from Lotka–Volterra on.", es: "Depredación, competencia y mutualismo, desde Lotka–Volterra." },
        modules: [
          {
            id: "predation",
            title: { en: "Predation", es: "Depredación" },
            units: [{ unit: "lotka-volterra" }],
          },
        ],
      },
      {
        id: "microbiome",
        slug: { en: "microbiome-dynamics", es: "dinamica-de-microbiomas" },
        title: { en: "Microbiome dynamics", es: "Dinámica de microbiomas" },
        summary: { en: "Communities of microbes as interacting populations.", es: "Comunidades de microbios como poblaciones que interactúan." },
        modules: [],
      },
      {
        id: "pkpd",
        slug: { en: "pharmacokinetics-and-pharmacodynamics", es: "farmacocinetica-y-farmacodinamica" },
        title: { en: "Pharmacokinetic and pharmacodynamic models", es: "Modelos farmacocinéticos y farmacodinámicos" },
        summary: { en: "How a drug spreads through the body and what it does there.", es: "Cómo se distribuye un fármaco en el cuerpo y qué hace allí." },
        modules: [],
      },
      {
        id: "regulatory-systems",
        slug: { en: "biological-regulatory-systems", es: "sistemas-biologicos-reguladores" },
        title: { en: "Biological regulatory systems", es: "Sistemas biológicos reguladores" },
        summary: { en: "Feedback loops, switches and clocks inside cells.", es: "Ciclos de retroalimentación, interruptores y relojes dentro de las células." },
        modules: [],
      },
    ],
  },
];
