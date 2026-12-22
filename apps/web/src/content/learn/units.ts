import type { UnitDef } from "../../lib/learn/model";

/**
 * Every unit with pages (ADR-030). Structure only: slugs, access, objectives, prerequisites and lessons. The
 * prose is in content/learn/<unit>/, the numbers in values.ts. Kept free of heavy imports: the proxy reads
 * it on every request to find Pro lessons.
 */
export const UNITS: readonly UnitDef[] = [
  {
    id: "simple-pendulum",
    slug: { en: "simple-pendulum", es: "pendulo-simple" },
    title: { en: "The simple pendulum", es: "El péndulo simple" },
    summary: {
      en: "From what an oscillation is to the exact period of a pendulum at any amplitude, with a laboratory to test every prediction.",
      es: "Desde qué es una oscilación hasta el período exacto de un péndulo a cualquier amplitud, con un laboratorio para poner a prueba cada predicción.",
    },
    intro: {
      en: "A weight on a string, pulled aside and let go, swings back and forth with a rhythm so steady that for three centuries clocks kept time with it. Why is it so regular, what sets its rhythm, and when does the textbook formula stop being true? This unit answers the three, from Newton's second law to the laboratory.",
      es: "Un peso colgado de un hilo, apartado y soltado, va y viene con un ritmo tan regular que durante tres siglos los relojes marcaron la hora con él. ¿Por qué es tan regular, qué fija su ritmo y cuándo deja de valer la fórmula de los libros? Esta unidad responde las tres preguntas, desde la segunda ley de Newton hasta el laboratorio.",
    },
    access: "free",
    sim: { id: "pendulum", preset: "large", presets: ["large", "small", "damped", "swing-or-spin"] },
    applications: [
      { en: "Pendulum clocks, which kept the world's time from 1656 until quartz.", es: "Los relojes de péndulo, que marcaron la hora del mundo desde 1656 hasta la llegada del cuarzo." },
      { en: "Measuring the local gravity g from a period, as gravimeters once did.", es: "Medir la gravedad local g a partir de un período, como hacían los antiguos gravímetros." },
      { en: "Any system near a stable equilibrium: a building swaying, a molecule vibrating, a swing.", es: "Cualquier sistema cerca de un equilibrio estable: un edificio que se balancea, una molécula que vibra, un columpio." },
    ],
    objectives: [
      { en: "Define amplitude, period, frequency and angular frequency, and read them off a graph.", es: "Definir amplitud, período, frecuencia y frecuencia angular, y leerlos en una gráfica." },
      { en: "Draw the free-body diagram of a pendulum and write Newton's second law along its path.", es: "Dibujar el diagrama de cuerpo libre de un péndulo y escribir la segunda ley de Newton a lo largo de su trayectoria." },
      { en: "Derive the equation of motion and, from the small-angle approximation, the period 2π√(L/g).", es: "Deducir la ecuación de movimiento y, con la aproximación de ángulo pequeño, el período 2π√(L/g)." },
      { en: "Predict how the period changes with length, gravity, mass and amplitude, and say when the approximation fails.", es: "Predecir cómo cambia el período con la longitud, la gravedad, la masa y la amplitud, y decir cuándo falla la aproximación." },
      { en: "Test those predictions in a simulation checked against independent references.", es: "Poner a prueba esas predicciones en una simulación comprobada contra referencias independientes." },
    ],
    prerequisites: {
      units: ["newtons-laws", "simple-harmonic-motion"],
      concepts: [
        { en: "Newton's second law, F = ma, and splitting a force into components.", es: "La segunda ley de Newton, F = ma, y la descomposición de una fuerza en componentes." },
        { en: "Sine and cosine, and angles in radians.", es: "Seno y coseno, y ángulos en radianes." },
        { en: "The derivative as a rate of change (velocity, acceleration).", es: "La derivada como tasa de cambio (velocidad, aceleración)." },
      ],
    },
    lessons: [
      {
        id: "oscillations",
        slug: { en: "oscillatory-motion", es: "movimiento-oscilatorio" },
        title: { en: "Oscillatory motion", es: "El movimiento oscilatorio" },
        summary: { en: "What an oscillation is, and the four numbers that describe one.", es: "Qué es una oscilación y los cuatro números que la describen." },
        kind: "concepts",
        minutes: 12,
      },
      {
        id: "forces",
        slug: { en: "forces-on-a-pendulum", es: "fuerzas-sobre-el-pendulo" },
        title: { en: "The physics of a pendulum", es: "La física del péndulo" },
        summary: { en: "The model, its two forces and Newton's second law along the arc.", es: "El modelo, sus dos fuerzas y la segunda ley de Newton a lo largo del arco." },
        kind: "concepts",
        minutes: 15,
      },
      {
        id: "equation",
        slug: { en: "equation-of-motion", es: "ecuacion-de-movimiento" },
        title: { en: "The equation of motion and the period", es: "La ecuación de movimiento y el período" },
        summary: { en: "From Newton's law to θ̈ = −(g/L) sin θ, and from the small-angle approximation to T₀ = 2π√(L/g).", es: "De la ley de Newton a θ̈ = −(g/L) sen θ, y de la aproximación de ángulo pequeño a T₀ = 2π√(L/g)." },
        kind: "derivation",
        minutes: 20,
      },
      {
        id: "behavior",
        slug: { en: "how-it-behaves", es: "como-se-comporta" },
        title: { en: "How the period behaves", es: "Cómo se comporta el período" },
        summary: { en: "Length, gravity, mass and amplitude: what changes the period, by how much, and where the formula fails.", es: "Longitud, gravedad, masa y amplitud: qué cambia el período, cuánto, y dónde falla la fórmula." },
        kind: "analysis",
        minutes: 18,
      },
      {
        id: "lab",
        slug: { en: "laboratory", es: "laboratorio" },
        title: { en: "Laboratory", es: "Laboratorio" },
        summary: { en: "Six experiments that put every prediction of the unit to the test.", es: "Seis experimentos que ponen a prueba cada predicción de la unidad." },
        kind: "lab",
        minutes: 25,
      },
      {
        id: "synthesis",
        slug: { en: "synthesis-and-assessment", es: "sintesis-y-evaluacion" },
        title: { en: "Synthesis and final assessment", es: "Síntesis y evaluación final" },
        summary: { en: "The unit on one page, the usual mistakes, and a final assessment to prove it.", es: "La unidad en una página, los errores frecuentes y una evaluación final para demostrarlo." },
        kind: "assessment",
        minutes: 20,
      },
    ],
    next: ["taylor-polynomials", "damped-oscillations", "lorenz-attractor"],
  },
  {
    id: "lorenz-attractor",
    slug: { en: "lorenz-attractor", es: "atractor-de-lorenz" },
    title: { en: "The Lorenz attractor", es: "El atractor de Lorenz" },
    summary: {
      en: "Three equations with nothing random in them, and still unpredictable: where they could rest, why they never do, and how fast a tiny difference grows.",
      es: "Tres ecuaciones sin nada de azar y, aun así, impredecibles: dónde podrían quedarse quietas, por qué nunca lo hacen y qué tan rápido crece una diferencia diminuta.",
    },
    intro: {
      en: "In 1963 Edward Lorenz reduced a layer of fluid heated from below to three equations, and found that two starts closer than any measurement could tell apart end up on completely different paths. Nothing in the equations is random: the unpredictability comes from the dynamics. This unit finds the points where the system could rest, shows why at the classic parameters it never does, and measures how fast a small error grows.",
      es: "En 1963 Edward Lorenz redujo una capa de fluido calentada desde abajo a tres ecuaciones, y descubrió que dos inicios más cercanos de lo que cualquier medición podría distinguir terminan en caminos completamente distintos. Nada en las ecuaciones es aleatorio: la impredecibilidad viene de la dinámica. Esta unidad encuentra los puntos donde el sistema podría quedarse quieto, muestra por qué con los parámetros clásicos nunca lo hace y mide qué tan rápido crece un error pequeño.",
    },
    access: "free",
    sim: { id: "lorenz", preset: "butterfly", presets: ["butterfly", "spiral", "rest"] },
    applications: [
      {
        en: "Convection: the model is a drastic simplification of a fluid heated from below, the Rayleigh–Bénard problem.",
        es: "La convección: el modelo es una simplificación drástica de un fluido calentado desde abajo, el problema de Rayleigh–Bénard.",
      },
      {
        en: "The same three equations describe exactly a chaotic waterwheel and, as Haken showed in 1975, a single-mode laser.",
        es: "Las mismas tres ecuaciones describen exactamente una rueda hidráulica caótica y, como mostró Haken en 1975, un láser de un solo modo.",
      },
      {
        en: "Why forecasts have a horizon: when errors grow exponentially, measuring better pushes the horizon back only a little.",
        es: "Por qué los pronósticos tienen un horizonte: cuando los errores crecen exponencialmente, medir mejor solo lo aleja un poco.",
      },
    ],
    objectives: [
      { en: "Say what each variable and parameter of the Lorenz model stands for, and what the model leaves out.", es: "Decir qué representa cada variable y cada parámetro del modelo de Lorenz, y qué deja fuera el modelo." },
      { en: "Find the equilibria and decide their stability from the eigenvalues of the Jacobian matrix.", es: "Encontrar los equilibrios y decidir su estabilidad con los valores propios de la matriz jacobiana." },
      { en: "Compute the Hopf value ρ_H and describe what changes when ρ crosses it.", es: "Calcular el valor de Hopf ρ_H y describir qué cambia cuando ρ lo cruza." },
      { en: "Measure the growth rate of a small separation and turn it into a prediction horizon.", es: "Medir la tasa de crecimiento de una separación pequeña y convertirla en un horizonte de predicción." },
      { en: "Tell chaos apart from randomness and from numerical error.", es: "Distinguir el caos del azar y del error numérico." },
    ],
    prerequisites: {
      units: ["linear-systems-plane", "equilibria-and-linearization"],
      concepts: [
        { en: "Derivatives and partial derivatives.", es: "Derivadas y derivadas parciales." },
        { en: "Eigenvalues of a matrix, and what their real part says (recapped in lesson 2).", es: "Valores propios de una matriz, y qué dice su parte real (se repasa en la lección 2)." },
        { en: "Exponentials and logarithms.", es: "Exponenciales y logaritmos." },
      ],
    },
    lessons: [
      {
        id: "model",
        slug: { en: "from-a-fluid-to-three-equations", es: "de-un-fluido-a-tres-ecuaciones" },
        title: { en: "From a fluid to three equations", es: "De un fluido a tres ecuaciones" },
        summary: { en: "What the model describes, what its variables and parameters mean, and what determinism does and does not promise.", es: "Qué describe el modelo, qué significan sus variables y parámetros, y qué promete el determinismo y qué no." },
        kind: "concepts",
        minutes: 15,
      },
      {
        id: "equilibria",
        slug: { en: "equilibria-and-stability", es: "equilibrios-y-estabilidad" },
        title: { en: "Equilibria and their stability", es: "Equilibrios y su estabilidad" },
        summary: { en: "Where the system could rest, the Jacobian, its eigenvalues, and the Hopf value ρ_H.", es: "Dónde podría quedarse quieto el sistema, la jacobiana, sus valores propios y el valor de Hopf ρ_H." },
        kind: "derivation",
        minutes: 25,
      },
      {
        id: "butterfly",
        slug: { en: "the-butterfly-effect-measured", es: "el-efecto-mariposa-medido" },
        title: { en: "The butterfly effect, measured", es: "El efecto mariposa, medido" },
        summary: { en: "How fast a tiny separation grows, and how long a prediction can last.", es: "Qué tan rápido crece una separación diminuta y cuánto puede durar una predicción." },
        kind: "analysis",
        minutes: 20,
      },
      {
        id: "lab",
        slug: { en: "laboratory", es: "laboratorio" },
        title: { en: "Laboratory", es: "Laboratorio" },
        summary: { en: "Six experiments: chaos, settling, rest, both sides of the Hopf value, and the price of precision.", es: "Seis experimentos: caos, asentamiento, reposo, los dos lados del valor de Hopf y el precio de la precisión." },
        kind: "lab",
        minutes: 25,
      },
      {
        id: "synthesis",
        slug: { en: "synthesis-and-assessment", es: "sintesis-y-evaluacion" },
        title: { en: "Synthesis and final assessment", es: "Síntesis y evaluación final" },
        summary: { en: "The unit on one page, the usual mistakes, and the final questions.", es: "La unidad en una página, los errores frecuentes y las preguntas finales." },
        kind: "assessment",
        minutes: 15,
      },
    ],
    next: ["van-der-pol", "logistic-map", "taylor-polynomials"],
  },
  {
    id: "taylor-polynomials",
    slug: { en: "taylor-polynomials", es: "polinomios-de-taylor" },
    title: { en: "Taylor polynomials", es: "Polinomios de Taylor" },
    summary: {
      en: "Approximate a smooth function by a polynomial, bound the error you make, and find how far the approximation reaches.",
      es: "Aproximar una función suave con un polinomio, acotar el error que se comete y encontrar hasta dónde llega la aproximación.",
    },
    intro: {
      en: "Computers evaluate sin, exp and ln with polynomials and a handful of arithmetic operations, and physics replaces sin θ by θ whenever it can. Taylor polynomials are the first and simplest way to build such approximations: they match a function's value and its first derivatives at one point. This unit builds them, bounds their error with Lagrange's remainder, and explains why some series stop working at a distance from the center where nothing seems to happen to the function.",
      es: "Los computadores evalúan sen, exp y ln con polinomios y unas pocas operaciones aritméticas, y la física cambia sen θ por θ siempre que puede. Los polinomios de Taylor son la primera y más simple manera de construir esas aproximaciones: igualan el valor de una función y sus primeras derivadas en un punto. Esta unidad los construye, acota su error con el resto de Lagrange y explica por qué algunas series dejan de funcionar a una distancia del centro donde a la función no parece pasarle nada.",
    },
    access: "pro",
    sim: { id: "taylor", preset: "log", presets: ["log", "arctan", "sine"] },
    applications: [
      {
        en: "Approximations in physics: sin θ ≈ θ for the pendulum, (1 + x)ⁿ ≈ 1 + nx, the kinetic energy as the second term of relativistic energy.",
        es: "Las aproximaciones de la física: sen θ ≈ θ en el péndulo, (1 + x)ⁿ ≈ 1 + nx, la energía cinética como segundo término de la energía relativista.",
      },
      {
        en: "Numerical methods: Euler's and Runge–Kutta's methods are designed by matching Taylor expansions term by term.",
        es: "Los métodos numéricos: los de Euler y Runge–Kutta se diseñan igualando desarrollos de Taylor término a término.",
      },
      {
        en: "Linearization: the stability of an equilibrium is decided by the first-order Taylor polynomial of the equations there.",
        es: "La linealización: la estabilidad de un equilibrio la decide el polinomio de Taylor de orden 1 de las ecuaciones en ese punto.",
      },
    ],
    objectives: [
      { en: "Build the Taylor polynomial of order n of a function about a point, from its derivatives.", es: "Construir el polinomio de Taylor de orden n de una función alrededor de un punto, a partir de sus derivadas." },
      { en: "Bound the error with Lagrange's remainder, and choose an order that guarantees a tolerance.", es: "Acotar el error con el resto de Lagrange y elegir un orden que garantice una tolerancia." },
      { en: "Find the radius of convergence from the nearest singularity in the complex plane.", es: "Encontrar el radio de convergencia a partir de la singularidad más cercana en el plano complejo." },
      { en: "Explain why a series can diverge where the function is perfectly smooth.", es: "Explicar por qué una serie puede divergir donde la función es perfectamente suave." },
    ],
    prerequisites: {
      units: ["derivative", "higher-derivatives"],
      concepts: [
        { en: "Derivatives of the elementary functions, and the chain rule.", es: "Las derivadas de las funciones elementales y la regla de la cadena." },
        { en: "Factorials and sums with Σ notation.", es: "Factoriales y sumas con la notación Σ." },
        { en: "Complex numbers: the modulus and the complex plane (recapped in lesson 3).", es: "Números complejos: el módulo y el plano complejo (se repasan en la lección 3)." },
      ],
    },
    lessons: [
      {
        id: "idea",
        slug: { en: "approximating-with-polynomials", es: "aproximar-con-polinomios" },
        title: { en: "Approximating with polynomials", es: "Aproximar con polinomios" },
        summary: { en: "Why polynomials, and how matching derivatives at one point builds the approximation.", es: "Por qué polinomios, y cómo igualar derivadas en un punto construye la aproximación." },
        kind: "concepts",
        minutes: 15,
        preview: true,
      },
      {
        id: "formula",
        slug: { en: "the-formula-and-its-error", es: "la-formula-y-su-error" },
        title: { en: "The formula and its error", es: "La fórmula y su error" },
        summary: { en: "The Taylor polynomial in general, Lagrange's remainder, and ln 1.5 to six decimals.", es: "El polinomio de Taylor en general, el resto de Lagrange y ln 1,5 con seis decimales." },
        kind: "derivation",
        minutes: 25,
      },
      {
        id: "convergence",
        slug: { en: "how-far-a-series-reaches", es: "hasta-donde-llega-una-serie" },
        title: { en: "How far a series reaches", es: "Hasta dónde llega una serie" },
        summary: { en: "The radius of convergence, and the complex singularities that decide it.", es: "El radio de convergencia y las singularidades complejas que lo deciden." },
        kind: "analysis",
        minutes: 20,
      },
      {
        id: "lab",
        slug: { en: "laboratory", es: "laboratorio" },
        title: { en: "Laboratory", es: "Laboratorio" },
        summary: { en: "Six experiments on convergence, error bounds and the center of the series.", es: "Seis experimentos sobre convergencia, cotas del error y el centro de la serie." },
        kind: "lab",
        minutes: 20,
      },
      {
        id: "synthesis",
        slug: { en: "synthesis-and-assessment", es: "sintesis-y-evaluacion" },
        title: { en: "Synthesis and final assessment", es: "Síntesis y evaluación final" },
        summary: { en: "The unit on one page, the usual mistakes, and the final questions.", es: "La unidad en una página, los errores frecuentes y las preguntas finales." },
        kind: "assessment",
        minutes: 15,
      },
    ],
    next: ["simple-pendulum", "lorenz-attractor", "power-series"],
  },
  {
    id: "linear-systems-plane",
    slug: { en: "linear-systems-in-the-plane", es: "sistemas-lineales-en-el-plano" },
    title: { en: "Linear systems in the plane", es: "Sistemas lineales en el plano" },
    summary: {
      en: "Two quantities that drive each other, u̇ = Au: how two eigenvalues decide every possible picture, from saddles to spirals.",
      es: "Dos cantidades que se impulsan entre sí, u̇ = Au: cómo dos valores propios deciden todos los dibujos posibles, de las sillas a las espirales.",
    },
    intro: {
      en: "A spring with friction, a circuit with a resistor, a drug moving between the blood and the tissues: in each, two quantities change at rates set by both of them. Written as one equation for a moving point in a plane, u̇ = Au, they all behave in one of a handful of ways, and two numbers of the matrix A tell which. This unit draws those pictures, finds the straight-line solutions behind them, and turns the whole classification into a single map.",
      es: "Un resorte con rozamiento, un circuito con una resistencia, un fármaco que pasa de la sangre a los tejidos: en cada uno, dos cantidades cambian a ritmos que fijan las dos. Escritos como una sola ecuación para un punto que se mueve en un plano, u̇ = Au, todos se comportan de una entre pocas maneras, y dos números de la matriz A dicen cuál. Esta unidad dibuja esas maneras, encuentra las soluciones en línea recta que hay detrás y convierte toda la clasificación en un solo mapa.",
    },
    access: "free",
    sim: { id: "linear-plane", preset: "spiral", presets: ["saddle", "node", "spiral", "center"] },
    applications: [
      {
        en: "Damped oscillators: a mass on a spring with friction and a circuit with a resistor, a coil and a capacitor obey the same equation, ẍ + pẋ + qx = 0.",
        es: "Los osciladores amortiguados: una masa en un resorte con rozamiento y un circuito con resistencia, bobina y condensador obedecen la misma ecuación, ẍ + pẋ + qx = 0.",
      },
      {
        en: "Compartment models in pharmacology: a drug passing between the blood and the tissues while the body clears it is a stable node.",
        es: "Los modelos de compartimentos en farmacología: un fármaco que pasa entre la sangre y los tejidos mientras el cuerpo lo elimina es un nodo estable.",
      },
      {
        en: "The stability of any equilibrium: near one, a nonlinear system behaves like its linear part, which is how the Lorenz unit decides its stability.",
        es: "La estabilidad de cualquier equilibrio: cerca de uno, un sistema no lineal se comporta como su parte lineal, y así decide la unidad de Lorenz su estabilidad.",
      },
    ],
    objectives: [
      { en: "Write a second-order equation as a first-order system, and read its phase plane: trajectories, direction field, equilibria.", es: "Escribir una ecuación de segundo orden como un sistema de primer orden y leer su plano de fase: trayectorias, campo de direcciones, equilibrios." },
      { en: "Find the straight-line solutions from the eigenvalues and eigenvectors of A, and build every solution from them.", es: "Encontrar las soluciones en línea recta a partir de los valores y vectores propios de A, y construir con ellas todas las soluciones." },
      { en: "Turn a complex pair α ± iβ into a rotation with angular frequency β inside an envelope e^{αt}.", es: "Convertir un par complejo α ± iβ en una rotación de frecuencia angular β dentro de una envolvente e^{αt}." },
      { en: "Classify the equilibrium from the trace and the determinant alone, on the trace–determinant map.", es: "Clasificar el equilibrio solo con la traza y el determinante, en el mapa traza–determinante." },
      { en: "Test every prediction in a simulation that also measures its own distance from the exact solution.", es: "Poner a prueba cada predicción en una simulación que además mide su propia distancia a la solución exacta." },
    ],
    prerequisites: {
      units: ["derivative", "linear-maps"],
      concepts: [
        { en: "The derivative as a rate of change, and the solution e^{λt} of ẋ = λx.", es: "La derivada como tasa de cambio, y la solución e^{λt} de ẋ = λx." },
        { en: "2×2 matrices: the product with a vector and the determinant.", es: "Matrices 2×2: el producto por un vector y el determinante." },
        { en: "Complex numbers a + ib (Euler's formula is recapped in lesson 3).", es: "Números complejos a + ib (la fórmula de Euler se repasa en la lección 3)." },
      ],
    },
    lessons: [
      {
        id: "phase-plane",
        slug: { en: "the-phase-plane", es: "el-plano-de-fase" },
        title: { en: "The phase plane", es: "El plano de fase" },
        summary: { en: "Two quantities as one point that moves, the arrows that move it, and why trajectories never cross.", es: "Dos cantidades como un solo punto que se mueve, las flechas que lo mueven y por qué las trayectorias nunca se cruzan." },
        kind: "concepts",
        minutes: 15,
      },
      {
        id: "eigen",
        slug: { en: "straight-line-solutions", es: "soluciones-en-linea-recta" },
        title: { en: "Straight-line solutions and eigenvalues", es: "Soluciones en línea recta y valores propios" },
        summary: { en: "Solutions that move along a line, the eigenvalues that set their pace, and every solution built from two of them.", es: "Soluciones que se mueven sobre una recta, los valores propios que fijan su ritmo y todas las soluciones construidas con dos de ellas." },
        kind: "derivation",
        minutes: 25,
      },
      {
        id: "complex",
        slug: { en: "spirals-and-centers", es: "espirales-y-centros" },
        title: { en: "Complex eigenvalues: spirals and centers", es: "Valores propios complejos: espirales y centros" },
        summary: { en: "When the eigenvalues are α ± iβ: a rotation at angular frequency β, growing or shrinking as e^{αt}.", es: "Cuando los valores propios son α ± iβ: una rotación de frecuencia angular β que crece o se encoge como e^{αt}." },
        kind: "derivation",
        minutes: 20,
      },
      {
        id: "map",
        slug: { en: "the-trace-determinant-map", es: "el-mapa-traza-determinante" },
        title: { en: "The trace–determinant map", es: "El mapa traza–determinante" },
        summary: { en: "Every linear system in the plane on one map, its borders, and what happens on them.", es: "Todos los sistemas lineales del plano en un mapa, sus fronteras y lo que pasa en ellas." },
        kind: "analysis",
        minutes: 20,
      },
      {
        id: "lab",
        slug: { en: "laboratory", es: "laboratorio" },
        title: { en: "Laboratory", es: "Laboratorio" },
        summary: { en: "Six experiments: saddles, a start on the line, nodes, an overdamped spring, a center and negative damping.", es: "Seis experimentos: sillas, un inicio sobre la recta, nodos, un resorte sobreamortiguado, un centro y amortiguamiento negativo." },
        kind: "lab",
        minutes: 25,
      },
      {
        id: "synthesis",
        slug: { en: "synthesis-and-assessment", es: "sintesis-y-evaluacion" },
        title: { en: "Synthesis and final assessment", es: "Síntesis y evaluación final" },
        summary: { en: "The unit on one page, the usual mistakes, and the final questions.", es: "La unidad en una página, los errores frecuentes y las preguntas finales." },
        kind: "assessment",
        minutes: 20,
      },
    ],
    next: ["equilibria-and-linearization", "van-der-pol", "lorenz-attractor"],
  },
  {
    id: "van-der-pol",
    slug: { en: "limit-cycles-the-van-der-pol-oscillator", es: "ciclos-limite-el-oscilador-de-van-der-pol" },
    title: { en: "Limit cycles: the Van der Pol oscillator", es: "Ciclos límite: el oscilador de Van der Pol" },
    summary: {
      en: "An oscillator that chooses its own size: friction that pushes small swings and brakes large ones, and the one closed orbit every motion ends on.",
      es: "Un oscilador que elige su propio tamaño: un rozamiento que empuja las oscilaciones pequeñas y frena las grandes, y la única órbita cerrada en la que acaba todo movimiento.",
    },
    intro: {
      en: "A pendulum clock, a beating heart and an electronic oscillator all keep a steady rhythm of their own size: nudge them, and they come back to the same swing. No linear system can do that. Balthasar van der Pol found the simplest equation that does while studying circuits with vacuum tubes in the 1920s. This unit follows the energy that its friction feeds in and takes out, proves that the swing settles at an amplitude close to 2, and explains the slow drifts and sudden jumps it makes when its friction is strong.",
      es: "Un reloj de péndulo, un corazón que late y un oscilador electrónico mantienen un ritmo estable de un tamaño propio: si se los perturba, vuelven a la misma oscilación. Ningún sistema lineal puede hacer eso. Balthasar van der Pol encontró la ecuación más simple que lo hace mientras estudiaba circuitos con válvulas de vacío en la década de 1920. Esta unidad sigue la energía que su rozamiento aporta y quita, demuestra que la oscilación se asienta en una amplitud cercana a 2 y explica las derivas lentas y los saltos bruscos que hace cuando su rozamiento es fuerte.",
    },
    access: "pro",
    sim: { id: "van-der-pol", preset: "portrait", presets: ["harmonic", "weak", "portrait", "relaxation"] },
    applications: [
      {
        en: "Electronic oscillators: Van der Pol found the equation in a circuit with a triode, a vacuum tube, which feeds energy into small oscillations and limits large ones; oscillator circuits that settle on their own amplitude work the same way.",
        es: "Los osciladores electrónicos: Van der Pol encontró la ecuación en un circuito con un tríodo, una válvula de vacío, que aporta energía a las oscilaciones pequeñas y limita las grandes; los circuitos osciladores que se asientan en su propia amplitud funcionan igual.",
      },
      {
        en: "The heartbeat: in 1928 Van der Pol and Van der Mark built a model of the heart from relaxation oscillators, the slow-and-sudden rhythm of lesson 3.",
        es: "El latido del corazón: en 1928 Van der Pol y Van der Mark construyeron un modelo del corazón con osciladores de relajación, el ritmo lento y brusco de la lección 3.",
      },
      {
        en: "Nerve impulses: the FitzHugh–Nagumo model of a neuron is a modified Van der Pol oscillator, with a slow recovery and a fast spike.",
        es: "Los impulsos nerviosos: el modelo de FitzHugh–Nagumo de una neurona es un oscilador de Van der Pol modificado, con una recuperación lenta y un disparo rápido.",
      },
    ],
    objectives: [
      { en: "Explain how a friction that pushes small swings and brakes large ones sets the size of an oscillation, from the energy it feeds in and takes out.", es: "Explicar cómo un rozamiento que empuja las oscilaciones pequeñas y frena las grandes fija el tamaño de una oscilación, a partir de la energía que aporta y quita." },
      { en: "Tell a limit cycle from the closed orbits of a center, and say why no linear system has one.", es: "Distinguir un ciclo límite de las órbitas cerradas de un centro, y decir por qué ningún sistema lineal tiene uno." },
      { en: "Classify the origin from its linearization, and derive the amplitude 2 of the cycle by averaging the energy over one turn.", es: "Clasificar el origen a partir de su linealización, y deducir la amplitud 2 del ciclo promediando la energía en una vuelta." },
      { en: "Explain relaxation oscillations with the cubic of the Liénard plane, and estimate their period as (3 − 2 ln 2)μ.", es: "Explicar las oscilaciones de relajación con la cúbica del plano de Liénard, y estimar su periodo como (3 − 2 ln 2)μ." },
      { en: "Test each estimate in a simulation that measures the period and the amplitude of its own runs.", es: "Poner a prueba cada estimación en una simulación que mide el periodo y la amplitud de sus propias corridas." },
    ],
    prerequisites: {
      units: ["linear-systems-plane"],
      concepts: [
        { en: "The phase plane, and the kinds of equilibrium of a linear system: spirals, nodes, centers (the linear-systems unit).", es: "El plano de fase y los tipos de equilibrio de un sistema lineal: espirales, nodos, centros (la unidad de sistemas lineales)." },
        { en: "The energy of a harmonic oscillator, (x² + ẋ²)/2.", es: "La energía de un oscilador armónico, (x² + ẋ²)/2." },
        { en: "Integrals of polynomials, of 1/x, and of sin² and cos² over a period.", es: "Integrales de polinomios, de 1/x, y de sen² y cos² en un periodo." },
      ],
    },
    lessons: [
      {
        id: "self-sustained",
        slug: { en: "an-oscillation-that-keeps-itself-going", es: "una-oscilacion-que-se-mantiene-sola" },
        title: { en: "An oscillation that keeps itself going", es: "Una oscilación que se mantiene sola" },
        summary: { en: "A friction that changes sign, the energy it feeds in and takes out, and the closed orbit where they balance.", es: "Un rozamiento que cambia de signo, la energía que aporta y quita, y la órbita cerrada donde se equilibran." },
        kind: "concepts",
        minutes: 15,
        preview: true,
      },
      {
        id: "limit-cycle",
        slug: { en: "the-limit-cycle", es: "el-ciclo-limite" },
        title: { en: "The limit cycle", es: "El ciclo límite" },
        summary: { en: "The origin that pushes out, the averaging that gives the amplitude 2, and the period for small μ.", es: "El origen que empuja hacia fuera, el promedio que da la amplitud 2 y el periodo para μ pequeño." },
        kind: "derivation",
        minutes: 25,
      },
      {
        id: "relaxation",
        slug: { en: "relaxation-oscillations", es: "oscilaciones-de-relajacion" },
        title: { en: "Relaxation oscillations", es: "Oscilaciones de relajación" },
        summary: { en: "Strong friction: slow drifts along a cubic, sudden jumps, and a period that grows like (3 − 2 ln 2)μ.", es: "Rozamiento fuerte: derivas lentas sobre una cúbica, saltos bruscos y un periodo que crece como (3 − 2 ln 2)μ." },
        kind: "analysis",
        minutes: 20,
      },
      {
        id: "lab",
        slug: { en: "laboratory", es: "laboratorio" },
        title: { en: "Laboratory", es: "Laboratorio" },
        summary: { en: "Six experiments: inside and outside, no friction, the same size for every μ, the small-μ period, a node at the origin and relaxation.", es: "Seis experimentos: dentro y fuera, sin rozamiento, el mismo tamaño para todo μ, el periodo con μ pequeño, un nodo en el origen y la relajación." },
        kind: "lab",
        minutes: 25,
      },
      {
        id: "synthesis",
        slug: { en: "synthesis-and-assessment", es: "sintesis-y-evaluacion" },
        title: { en: "Synthesis and final assessment", es: "Síntesis y evaluación final" },
        summary: { en: "The unit on one page, the usual mistakes, and the final questions.", es: "La unidad en una página, los errores frecuentes y las preguntas finales." },
        kind: "assessment",
        minutes: 20,
      },
    ],
    next: ["lorenz-attractor", "equilibria-and-linearization", "logistic-map"],
  },
];

export const unitById = (id: string): UnitDef | undefined => UNITS.find((u) => u.id === id);
