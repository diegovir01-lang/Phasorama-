import type { ReactNode } from "react";
import type { Locale } from "@/lib/learn/model";
import { C, DEG, f1, plot, Text } from "./kit";
import { LinearCoverDrawing } from "./linear";
import { LorenzCoverDrawing } from "./lorenz";
import { LvCoverDrawing } from "./lv";
import { MapsCoverDrawing } from "./maps";
import { OrbitCoverDrawing } from "./orbit";
import { CoupledCoverDrawing } from "./coupled";
import { ResonanceCoverDrawing } from "./resonance";
import { LogisticCoverDrawing } from "./logistic";
import { RiemannCoverDrawing } from "./riemann";
import { SirCoverDrawing } from "./sir";
import { TaylorCoverDrawing } from "./taylor";
import { VdpCoverDrawing } from "./vdp";
import { WellCoverDrawing } from "./well";
import { EARTH, portrait } from "./pendulum-data";
import { StringCoverDrawing } from "./string";
import { ProjectileCoverDrawing } from "./projectile";
import { MotionCoverDrawing } from "./motion";
import { NewtonCoverDrawing } from "./newton";
import { WorkCoverDrawing } from "./work";
import { EnergyCoverDrawing } from "./energy";
import { ConservationCoverDrawing } from "./conservation";

/**
 * Unit covers (ADR-033): the one picture a unit builds up to, computed from the unit's own model and shown on its
 * front page. A cover is not decoration: its caption says what the reader will be able to read in it by the end.
 */

const TEXT = {
  en: {
    "simple-pendulum": {
      label: "The phase plane of a frictionless pendulum, angle across and angular velocity up: closed loops around the bottom, where it swings; wavy lines above and below, where it spins over the top; and the separatrix between them.",
      caption: "Every motion of a frictionless pendulum in one picture: inside the separatrix it swings, outside it spins. By the end of the unit you can read it.",
      swings: "swings",
      spins: "spins",
      separatrix: "separatrix",
    },
    "lorenz-attractor": {
      label: "One trajectory of the Lorenz equations at ρ = 28 over 30 seconds, seen from the side, x across and z up: two wings, the right one around the equilibrium C₊ and the left one around C₋, with the origin O below, between them.",
      caption: "One trajectory of Lorenz's equations, seen from the side: it circles C₊, then C₋, and never repeats. By the end of the unit you can say why it never settles, and why no one can tell which wing it will be on a minute from now.",
    },
    "taylor-polynomials": {
      label: "sin x for x from −7.5 to 7.5, drawn dark, with its Taylor polynomials about 0 of orders 1, 3, 5 and so on up to 15, drawn in blue. Each one follows the curve near 0 and then leaves it, and each higher order leaves it farther out.",
      caption: "sin x and its Taylor polynomials about 0, orders 1 to 15: each new term follows the curve a little farther. By the end of the unit you can say how large each one's error is, and how far a series can reach.",
    },
    "linear-systems-plane": {
      label: "The trace–determinant map, trace across and determinant up, with its magenta borders: the trace axis, the upper half of the determinant axis and the parabola Δ = τ²/4. In each region sits a small phase portrait of a system from it: a saddle below the trace axis; a stable node at the left and an unstable node at the right, outside the parabola; a stable spiral, a center and an unstable spiral above, inside it. Orange lines mark the straight-line solutions of the saddle and the nodes.",
      caption: "Every linear system in the plane is one point on this map, and its point says what its trajectories do: saddle, node, spiral or center. By the end of the unit you can place a system on it from two numbers, and draw its portrait.",
    },
    "van-der-pol": {
      label: "The phase plane of the Van der Pol oscillator with μ = 1.5, x across and y up. A bold orange closed curve, the limit cycle, goes around the origin and reaches x = ±2. Thin blue trajectories spiral out onto it from next to the origin, and others come in onto it from far outside, from the corners of the picture; all of them end running clockwise along the cycle.",
      caption: "Starts near the origin and far from it, and every one ends on the same closed orbit: the limit cycle. By the end of the unit you can say why it exists, why its amplitude is close to 2 whatever μ is, and how long one turn takes.",
    },
    "lotka-volterra": {
      label: "The phase plane of the unit's predator–prey example, prey across and predators up. Five nested blue closed orbits, one drawn bolder, turn counterclockwise around the equilibrium where both live, marked by an ink dot where two dashed magenta nullclines cross: the horizontal line where the prey stop changing and the vertical line where the predators do. The larger orbits pass close to the axes.",
      caption: "Prey and predators rising and falling in turn, each start on its own closed orbit. By the end of the unit you can say why every orbit closes, why each one averages the same numbers, and what fishing or a limit on the prey does to them.",
    },
    resonance: {
      label: "Resonance curves of one spring for five dampings: the steady amplitude against the drive's frequency, which runs across, with the natural frequency ω₀ marked by a dotted vertical line. Each blue curve starts at the same height on the left, rises to a peak just below ω₀ and falls toward zero on the right; the lighter the damping, the taller and narrower the peak, and the most lightly damped curve is drawn boldest. A dashed ink curve, the lag of that spring, stays near zero on the left, climbs steeply across ω₀ and levels off near the top on the right.",
      caption: "One spring, pushed in rhythm at every frequency, for five dampings: the lighter the damping, the taller and narrower the peak near its natural frequency. By the end of the unit you can say how far it swings and how late, why the peak has the width it has, and what happens with no damping at all.",
    },
    sir: {
      label: "The triangle of possible states of an epidemic, the susceptible share across and the infectious share up, bounded by an ink line where the two add up to the whole population. Six blue trajectories start on or near that line and the bottom edge; each rises, turns over on a dashed magenta vertical line and comes down to the bottom edge at a hollow marker, to the left of the line. The highest is drawn boldest.",
      caption: "Epidemics from six starts, one disease: each peaks on the same line and ends at a point the theory predicts, with some people never infected. By the end of the unit you can say where that line is, how high each peak goes and how many are infected in the end.",
    },
    "linear-maps": {
      label: "One matrix moving the whole plane. Gray lines show where the square grid goes: a grid of identical slanted parallelograms, with the image of the unit square shaded. A blue arrow and an orange arrow from the origin are the images of the two basis vectors. The dashed unit circle becomes a magenta ellipse, and two dashed gray lines through the origin mark the two directions the map does not turn.",
      caption: "One matrix moves the whole plane: the square grid becomes a grid of parallelograms, the circle an ellipse, and two directions stay on their lines. By the end of the unit you can read the matrix from the picture, say how it changes every area, and find the directions it does not turn.",
    },
    "riemann-sums": {
      label: "The curve y = x³ − 3x from 0 to 2, drawn in ink over sixteen thin rectangles that reach from the axis to the curve at the middle of each. From 0 to about 1.7 the curve is below the axis and its rectangles hang down, in orange; after that it rises above the axis, and the last few rectangles stand up, in blue.",
      caption: "Thin strips under a curve, blue where they add and orange where they subtract: together they close in on the integral. By the end of the unit you can build the sums, say how fast each rule's error falls, and choose the rule that needs the fewest strips.",
    },
    "logistic-map": {
      label: "The bifurcation diagram of the logistic map in blue, for growth rates from 2.8 to 4 across and populations from 0 to 1 up. On the left a single curve rises, splits in two, and each branch splits again, faster and faster; past the splittings the points fill bands that widen until they cover the whole height at the right edge, broken by narrow white gaps, the widest holding three thin branches.",
      caption: "One rule, x ↦ r x (1 − x), and every value of r in one picture: a single value splits into two, four, eight and then into chaos, broken by windows of order. By the end of the unit you can say where each splitting happens, why it happens, and how long a prediction lasts once chaos begins.",
    },
    "equilibria-and-linearization": {
      label: "The plane of a ball in a double well with friction, position across and velocity up. Two filled dots, the bottoms of the two valleys, sit left and right of a half-filled dot at the center, the top of the hump between them. Solid orange curves come into the center from the upper left and the lower right and wind outward around the valleys; dashed orange curves leave the center toward each valley. Blue trajectories start near the edges, swing across, and spiral into one valley or the other.",
      caption: "Every start of a ball in a double well ends in one of two valleys, and the orange curves through the hump decide which. By the end of the unit you can find the resting states, say from two numbers how each attracts or repels, tell when that verdict can be trusted, and draw the border between the valleys.",
    },
    "orbits-and-keplers-laws": {
      label: "A long, thin blue ellipse, a comet's orbit, stretching far to the left of an orange Sun near its right end, with the gray circles of Venus, the Earth and Mars around the Sun. Twelve wedges from the Sun to the comet's path, shaded alternately dark and light, split the orbit into twelve equal times: near the Sun they are long, thin slivers; far away they are short and wide.",
      caption: "A comet through the inner planets, its orbit cut into twelve wedges of equal time: thin and fast near the Sun, wide and slow far away, all of the same area. By the end of the unit you can say why the orbit is an ellipse, why the areas are equal, how long the comet takes to come back, and how fast it would need to go to never return.",
    },
    "coupled-oscillators-and-normal-modes": {
      label: "Above, two blocks between two walls, blue on the left and orange on the right, each held by its own spring and joined to the other by a magenta spring. Below, two traces against time: the swing of the blue block starts large and shrinks to nothing halfway across, inside a dashed envelope, while the swing of the orange block, below it, grows from nothing to full size at the same moment and then shrinks again as the blue one returns.",
      caption: "Two masses joined by a spring, and a swing that passes from one to the other and back while the total energy stays the same. By the end of the unit you can say why it happens, how long it takes, which starts never exchange anything, and at what frequency a push on one mass leaves it perfectly still.",
    },
    "waves-on-a-string": {
      label: "A string held at both ends, drawn in blue, a moment after being plucked near its left end: a dashed gray triangle marks the plucked shape it started from, and two copies of half its size, dashed orange and dotted magenta, run apart along the string and add up to the blue curve. Below, ten blue bars, one for each harmonic, fall from left to right, with the fifth and the tenth empty.",
      caption: "A plucked string is two waves running apart and, at the same time, a sum of harmonics, each with its own note. By the end of the unit you can say how fast the waves travel, which notes the string can sound, and which of them a pluck leaves out.",
    },
    "projectile-motion": {
      label: "A ball's flight through air, drawn in blue at the same scale across and up, with hollow dots every 0.4 s: it rises to about 23 m and comes down steeply, landing about 87 m away, inside a dashed gray parabola that, without air, would have landed about 161 m away. At one point on the way up, three arrows leave the ball: an orange one across, a magenta one up, and a black one, their sum, along the path. Below, the range against the launch angle: a dashed gray hump symmetric about 45° without air, and a lower blue hump with drag, its highest point, marked with a dot, a little below 45°.",
      caption: "A fast ball through air, beside the parabola it would follow without it, and the range it reaches at every angle. By the end of the unit you can say why the parabola is a parabola, which angle throws farthest, and what the air changes: how high, how far, how steep, and at which angle.",
    },
    "uniform-acceleration": {
      label: "Above, the positions against time of a car that sets off from rest, a blue curve bending up, and a truck that passes it at a steady speed, an orange straight line, both with hollow dots every 2 s. The truck leads at first; a dashed black line touching the car's curve where it runs parallel to the truck's line marks the moment the gap is widest, and a black dot marks where the car catches up. Below, their velocities: the car's a rising blue line, with the area under it shaded up to the moment it reaches the truck's speed, and the truck's a flat orange line, crossing at a black dot.",
      caption: "A car that sets off from rest as a truck passes it: positions above, velocities below. By the end of the unit you can say where the car catches up, when the truck leads by the most, why the distance is the area under the velocity, how far a car needs to stop, and how high a ball thrown up will rise.",
    },
    "newtons-laws": {
      label: "On the left, a block on a floor seen from the side, with the forces on it at one scale: its weight down and the floor's push up, in black, of the same length; a push to the right, in orange; a shorter friction to the left along the floor, in magenta; and above the block, in blue, the net force to the right, the push minus the friction. On the right, the velocity of a block pushed for 2 s and then let go: a blue line that rises in a straight line over an orange strip while the push acts, to an orange dot, then falls in a straight line to zero, at a magenta dot, where friction has stopped it, and stays there.",
      caption: "A pushed block and the forces on it, beside the velocity of a block pushed for 2 s and then left to friction. By the end of the unit you can say what each force is, which of them pair up, what acceleration a net force gives a mass, how hard a push must be to start a block moving, how far it slides once let go, and when a block on a slope stays put.",
    },
    work: {
      label: "On the left, a block on a rough floor seen from the side, pulled by a rope at 30° above the floor: an orange arrow along the rope, and a dashed orange arrow, its part along the floor. Its weight points down and the floor's push up, in black, the push shorter than the weight because the rope lifts part of it; a magenta arrow along the floor, against the motion, is the friction; and a black arrow under the block marks its displacement. On the right, four bars for the work done after 4 s: the rope's, a tall orange bar above zero; the friction's, a shorter magenta bar below zero; their sum, a blue bar; and the change in kinetic energy, a blue outline just as tall.",
      caption: "A block dragged by a rope at an angle, beside the work each force has done and the kinetic energy it gained. By the end of the unit you can say which forces do work and with what sign, why the net work is the change in ½mv², how far a body slides before it stops, what a spring gives back, and how fast a force does its work.",
    },
    "kinetic-potential-energy": {
      label: "Above, the coaster's track seen from the side: a gray curve with a first valley, a hill 6 m high, a shallower second valley and a last rise, with a blue car on its way down into the second valley. Below, the same car's energy diagram: an orange curve U(x) with the track's shape, a black line at E = 72 J above the hilltop, and a blue segment from the curve up to the line under the car, its kinetic energy there. Hollow markers on the line, where it meets the curve near both ends of the track, are the turning points.",
      caption:
        "A car on a coaster above its energy diagram. By the end of the unit you will be able to say how fast a body goes from its kinetic energy, how much gravitational and elastic potential energy it stores and where the zero lies, how fast it arrives at the bottom of any slide, where it turns back, whether it gets over a hill and which resting points are stable.",
    },
    "energy-conservation": {
      label: "Above, a valley seen from the side: a curve drawn in magenta, rough all along, with a blue car on its way up the right side. Below, the same car's energies stacked against time over 12 s: an orange band, its gravitational potential energy, and a blue one, its kinetic energy, that trade places on every swing and shrink, while a magenta band on top, the thermal energy, grows until it fills almost all of it. The stack's top stays on a dashed black line, the energy the car started with.",
      caption:
        "A car in a rough valley above its energies stacked against time. By the end of the unit you will be able to say where the energy friction takes goes, why energy is conserved when mechanical energy is not, how far a body slides before it stops, when friction holds it on a slope, why a curve presses it harder, and how fast friction turns energy into heat.",
    },
  },
  es: {
    "simple-pendulum": {
      label: "El plano de fase de un péndulo sin rozamiento, con el ángulo en horizontal y la velocidad angular en vertical: lazos cerrados alrededor de abajo, donde oscila; líneas onduladas arriba y abajo, donde da vueltas por arriba; y la separatriz entre ellos.",
      caption: "Todos los movimientos de un péndulo sin rozamiento en una imagen: dentro de la separatriz oscila, fuera de ella da vueltas. Al final de la unidad sabrás leerla.",
      swings: "oscila",
      spins: "da vueltas",
      separatrix: "separatriz",
    },
    "lorenz-attractor": {
      label: "Una trayectoria de las ecuaciones de Lorenz con ρ = 28 durante 30 segundos, vista de lado, con x en horizontal y z en vertical: dos alas, la derecha alrededor del equilibrio C₊ y la izquierda alrededor de C₋, con el origen O debajo, entre ellas.",
      caption: "Una trayectoria de las ecuaciones de Lorenz, vista de lado: rodea C₊, luego C₋, y nunca se repite. Al final de la unidad sabrás decir por qué nunca se asienta, y por qué nadie puede saber en qué ala estará dentro de un minuto.",
    },
    "taylor-polynomials": {
      label: "sen x para x de −7,5 a 7,5, en oscuro, con sus polinomios de Taylor alrededor de 0 de órdenes 1, 3, 5 y así hasta 15, en azul. Cada uno sigue a la curva cerca de 0 y luego se aparta, y cada orden más alto se aparta más lejos.",
      caption: "sen x y sus polinomios de Taylor alrededor de 0, de órdenes 1 a 15: cada término nuevo sigue a la curva un poco más lejos. Al final de la unidad sabrás decir qué tan grande es el error de cada uno y hasta dónde llega una serie.",
    },
    "linear-systems-plane": {
      label: "El mapa traza–determinante, con la traza en horizontal y el determinante en vertical, y sus fronteras magenta: el eje de la traza, la mitad superior del eje del determinante y la parábola Δ = τ²/4. En cada región hay un pequeño retrato de fase de un sistema de ella: una silla debajo del eje de la traza; un nodo estable a la izquierda y uno inestable a la derecha, fuera de la parábola; una espiral estable, un centro y una espiral inestable arriba, dentro de ella. Rectas naranjas marcan las soluciones en línea recta de la silla y de los nodos.",
      caption: "Cada sistema lineal en el plano es un punto de este mapa, y su punto dice qué hacen sus trayectorias: silla, nodo, espiral o centro. Al final de la unidad sabrás ubicar un sistema en él con dos números y dibujar su retrato.",
    },
    "van-der-pol": {
      label: "El plano de fase del oscilador de Van der Pol con μ = 1,5, con x en horizontal e y en vertical. Una curva cerrada naranja gruesa, el ciclo límite, rodea el origen y llega a x = ±2. Trayectorias azules finas se abren en espiral hasta ella desde junto al origen, y otras llegan a ella desde muy lejos, desde las esquinas de la imagen; todas acaban recorriendo el ciclo en sentido horario.",
      caption: "Arranques cerca del origen y lejos de él, y todos acaban en la misma órbita cerrada: el ciclo límite. Al final de la unidad sabrás decir por qué existe, por qué su amplitud es cercana a 2 sea cual sea μ y cuánto dura una vuelta.",
    },
    "lotka-volterra": {
      label: "El plano de fase del ejemplo de depredador y presa de la unidad, con las presas en horizontal y los depredadores en vertical. Cinco órbitas cerradas azules, una dentro de otra y una más gruesa, giran en sentido antihorario alrededor del equilibrio donde viven las dos especies, marcado con un punto en tinta donde se cortan dos nulclinas magenta a trazos: la recta horizontal donde las presas dejan de cambiar y la vertical donde lo hacen los depredadores. Las órbitas mayores pasan cerca de los ejes.",
      caption: "Presas y depredadores que suben y bajan por turnos, cada inicio en su propia órbita cerrada. Al final de la unidad sabrás decir por qué se cierra cada órbita, por qué todas promedian los mismos números y qué les hacen la pesca o un límite para las presas.",
    },
    resonance: {
      label: "Curvas de resonancia de un resorte con cinco amortiguamientos: la amplitud estacionaria según la frecuencia del forzamiento, en horizontal, con la frecuencia natural ω₀ marcada por una línea vertical punteada. Cada curva azul empieza a la misma altura a la izquierda, sube hasta un pico justo por debajo de ω₀ y baja hacia cero a la derecha; cuanto menor el amortiguamiento, más alto y estrecho el pico, y la curva menos amortiguada va más gruesa. Una curva a trazos en tinta, el desfase de ese resorte, se queda cerca de cero a la izquierda, sube con fuerza al cruzar ω₀ y se estabiliza cerca de arriba a la derecha.",
      caption: "Un resorte empujado con ritmo a todas las frecuencias, con cinco amortiguamientos: cuanto menor el amortiguamiento, más alto y estrecho el pico cerca de su frecuencia natural. Al final de la unidad sabrás decir cuánto oscila y con cuánto retraso, por qué el pico tiene el ancho que tiene y qué pasa sin ningún amortiguamiento.",
    },
    sir: {
      label: "El triángulo de los estados posibles de una epidemia, la fracción susceptible en horizontal y la infecciosa en vertical, limitado por una recta de tinta donde las dos suman toda la población. Seis trayectorias azules empiezan sobre esa recta o cerca del borde inferior; cada una sube, da la vuelta sobre una recta vertical magenta a trazos y baja al borde inferior en un marcador hueco, a la izquierda de la recta. La más alta va más gruesa.",
      caption: "Epidemias desde seis inicios, una sola enfermedad: cada una llega a su pico sobre la misma recta y termina en un punto que la teoría predice, con algunas personas que nunca se infectan. Al final de la unidad sabrás decir dónde está esa recta, qué tan alto llega cada pico y cuántos se infectan al final.",
    },
    "linear-maps": {
      label: "Una matriz que mueve todo el plano. Líneas grises muestran a dónde va la cuadrícula cuadrada: una cuadrícula de paralelogramos inclinados idénticos, con la imagen del cuadrado unidad sombreada. Una flecha azul y una naranja desde el origen son las imágenes de los dos vectores de la base. El círculo unidad a trazos se convierte en una elipse magenta, y dos rectas grises a trazos por el origen marcan las dos direcciones que la transformación no gira.",
      caption: "Una matriz mueve todo el plano: la cuadrícula cuadrada se convierte en una de paralelogramos, el círculo en una elipse, y dos direcciones se quedan en sus rectas. Al final de la unidad sabrás leer la matriz en la imagen, decir cómo cambia cada área y hallar las direcciones que no gira.",
    },
    "riemann-sums": {
      label: "La curva y = x³ − 3x de 0 a 2, dibujada en tinta sobre dieciséis rectángulos delgados que van del eje a la curva en el medio de cada uno. De 0 a cerca de 1,7 la curva está bajo el eje y sus rectángulos cuelgan hacia abajo, en naranja; después sube por encima del eje, y los últimos rectángulos se levantan, en azul.",
      caption: "Franjas delgadas bajo una curva, azules donde suman y naranjas donde restan: juntas se acercan a la integral. Al final de la unidad sabrás construir las sumas, decir qué tan rápido cae el error de cada regla y elegir la regla que necesita menos franjas.",
    },
    "logistic-map": {
      label: "El diagrama de bifurcación del mapa logístico en azul, con tasas de crecimiento de 2,8 a 4 en horizontal y poblaciones de 0 a 1 en vertical. A la izquierda sube una sola curva, se divide en dos, y cada rama se vuelve a dividir, cada vez más rápido; pasadas las divisiones los puntos llenan bandas que se ensanchan hasta cubrir toda la altura en el borde derecho, interrumpidas por estrechos huecos blancos, el más ancho con tres ramas delgadas.",
      caption: "Una regla, x ↦ r x (1 − x), y todos los valores de r en una imagen: un solo valor se divide en dos, cuatro, ocho y luego en caos, interrumpido por ventanas de orden. Al final de la unidad sabrás decir dónde ocurre cada división, por qué ocurre y cuánto dura una predicción una vez que empieza el caos.",
    },
    "equilibria-and-linearization": {
      label: "El plano de una bola en un pozo doble con fricción, la posición en horizontal y la velocidad en vertical. Dos puntos llenos, los fondos de los dos valles, a izquierda y derecha de un punto medio lleno en el centro, la cima de la loma entre ellos. Curvas naranjas continuas llegan al centro desde arriba a la izquierda y desde abajo a la derecha y se enrollan hacia fuera alrededor de los valles; curvas naranjas a trazos salen del centro hacia cada valle. Trayectorias azules parten cerca de los bordes, cruzan el plano y entran en espiral a un valle o al otro.",
      caption: "Todo inicio de una bola en un pozo doble termina en uno de dos valles, y las curvas naranjas que pasan por la loma deciden cuál. Al final de la unidad sabrás encontrar los estados de reposo, decir con dos números cómo atrae o repele cada uno, saber cuándo se puede confiar en ese veredicto y dibujar la frontera entre los valles.",
    },
    "orbits-and-keplers-laws": {
      label: "Una elipse azul larga y delgada, la órbita de un cometa, que se extiende lejos a la izquierda de un Sol naranja cerca de su extremo derecho, con las circunferencias grises de Venus, la Tierra y Marte alrededor del Sol. Doce cuñas del Sol al camino del cometa, sombreadas alternando oscuro y claro, dividen la órbita en doce tiempos iguales: cerca del Sol son astillas largas y delgadas; lejos son cortas y anchas.",
      caption: "Un cometa entre los planetas interiores, con su órbita cortada en doce cuñas de tiempo igual: delgadas y rápidas cerca del Sol, anchas y lentas lejos, todas de la misma área. Al final de la unidad sabrás decir por qué la órbita es una elipse, por qué las áreas son iguales, cuánto tarda el cometa en volver y qué tan rápido tendría que ir para no regresar nunca.",
    },
    "coupled-oscillators-and-normal-modes": {
      label: "Arriba, dos bloques entre dos paredes, azul a la izquierda y naranja a la derecha, cada uno sujeto por su propio resorte y unido al otro por un resorte magenta. Abajo, dos trazos en función del tiempo: la oscilación del bloque azul empieza grande y se reduce a nada a mitad de camino, dentro de una envolvente a trazos, mientras la oscilación del bloque naranja, debajo, crece de nada a su tamaño completo en el mismo instante y luego vuelve a reducirse cuando regresa la azul.",
      caption: "Dos masas unidas por un resorte, y una oscilación que pasa de una a otra y regresa mientras la energía total se mantiene. Al final de la unidad sabrás decir por qué ocurre, cuánto tarda, qué inicios nunca intercambian nada y a qué frecuencia un empuje sobre una masa la deja perfectamente quieta.",
    },
    "waves-on-a-string": {
      label: "Una cuerda sujeta por los dos extremos, dibujada en azul, un momento después de pulsarla cerca de su extremo izquierdo: un triángulo gris a trazos marca la forma pulsada de la que partió, y dos copias de la mitad de su tamaño, naranja a trazos y magenta punteada, se separan a lo largo de la cuerda y suman la curva azul. Abajo, diez barras azules, una por cada armónico, bajan de izquierda a derecha, con la quinta y la décima vacías.",
      caption: "Una cuerda pulsada son dos ondas que se separan y, a la vez, una suma de armónicos, cada uno con su propia nota. Al final de la unidad sabrás decir qué tan rápido viajan las ondas, qué notas puede dar la cuerda y cuáles de ellas deja fuera una pulsación.",
    },
    "projectile-motion": {
      label: "El vuelo de una bola en el aire, dibujado en azul con la misma escala en horizontal y en vertical, con puntos huecos cada 0,4 s: sube hasta unos 23 m y baja empinada, cayendo a unos 87 m, dentro de una parábola gris discontinua que, sin aire, habría caído a unos 161 m. En un punto de la subida salen tres flechas de la bola: una naranja horizontal, una magenta hacia arriba y una negra, su suma, a lo largo de la trayectoria. Abajo, el alcance frente al ángulo de lanzamiento: una joroba gris discontinua simétrica respecto a 45° sin aire, y una joroba azul más baja con arrastre, con su punto más alto, marcado con un punto, un poco por debajo de 45°.",
      caption: "Una bola rápida en el aire, junto a la parábola que seguiría sin él, y el alcance que logra con cada ángulo. Al final de la unidad sabrás decir por qué la parábola es una parábola, qué ángulo lanza más lejos y qué cambia el aire: qué tan alto, qué tan lejos, qué tan empinado y con qué ángulo.",
    },
    "uniform-acceleration": {
      label: "Arriba, las posiciones contra el tiempo de un auto que arranca desde el reposo, una curva azul que se dobla hacia arriba, y de un camión que lo rebasa a rapidez constante, una recta naranja, los dos con puntos huecos cada 2 s. Al principio el camión va adelante; una recta negra discontinua que toca la curva del auto donde es paralela a la recta del camión marca el instante de mayor separación, y un punto negro marca dónde lo alcanza el auto. Abajo, sus velocidades: la del auto, una recta azul que sube, con el área bajo ella sombreada hasta que alcanza la rapidez del camión, y la del camión, una recta naranja plana, que se cruzan en un punto negro.",
      caption: "Un auto que arranca desde el reposo cuando un camión lo rebasa: las posiciones arriba, las velocidades abajo. Al final de la unidad sabrás decir dónde lo alcanza el auto, cuándo lleva el camión la mayor ventaja, por qué la distancia es el área bajo la velocidad, cuánto necesita un auto para detenerse y qué tan alto sube una bola lanzada hacia arriba.",
    },
    "newtons-laws": {
      label: "A la izquierda, un bloque sobre un piso visto de lado, con las fuerzas sobre él a una misma escala: su peso hacia abajo y el empuje del piso hacia arriba, en negro, del mismo largo; un empujón hacia la derecha, en naranja; un rozamiento más corto hacia la izquierda a lo largo del piso, en magenta; y encima del bloque, en azul, la fuerza neta hacia la derecha, el empujón menos el rozamiento. A la derecha, la velocidad de un bloque empujado durante 2 s y luego soltado: una línea azul que sube en línea recta sobre una franja naranja mientras actúa el empujón, hasta un punto naranja, y luego baja en línea recta hasta cero, en un punto magenta, donde el rozamiento lo ha detenido, y se queda ahí.",
      caption: "Un bloque empujado y las fuerzas sobre él, junto a la velocidad de un bloque empujado durante 2 s y luego dejado al rozamiento. Al final de la unidad sabrás decir qué es cada fuerza, cuáles forman pares, qué aceleración da una fuerza neta a una masa, qué tan fuerte debe ser un empujón para poner en marcha un bloque, cuánto se desliza una vez soltado y cuándo se queda quieto un bloque en una pendiente.",
    },
    work: {
      label: "A la izquierda, un bloque sobre un piso áspero visto de lado, tirado por una cuerda a 30° sobre el piso: una flecha naranja a lo largo de la cuerda, y una flecha naranja discontinua, su parte a lo largo del piso. Su peso apunta hacia abajo y el empuje del piso hacia arriba, en negro, el empuje más corto que el peso porque la cuerda levanta parte de él; una flecha magenta a lo largo del piso, en contra del movimiento, es el rozamiento; y una flecha negra bajo el bloque marca su desplazamiento. A la derecha, cuatro barras para el trabajo hecho a los 4 s: el de la cuerda, una barra naranja alta sobre el cero; el del rozamiento, una barra magenta más corta bajo el cero; su suma, una barra azul; y el cambio de energía cinética, un contorno azul igual de alto.",
      caption: "Un bloque arrastrado por una cuerda en ángulo, junto al trabajo que ha hecho cada fuerza y la energía cinética que ganó. Al final de la unidad sabrás decir qué fuerzas hacen trabajo y con qué signo, por qué el trabajo neto es el cambio de ½mv², cuánto se desliza un cuerpo antes de detenerse, qué devuelve un resorte y qué tan rápido hace una fuerza su trabajo.",
    },
    "kinetic-potential-energy": {
      label: "Arriba, la pista de la montaña rusa vista de lado: una curva gris con un primer valle, una colina de 6 m de alto, un segundo valle menos hondo y una última subida, con un carrito azul que baja hacia el segundo valle. Abajo, el diagrama de energía del mismo carrito: una curva naranja U(x) con la forma de la pista, una recta negra en E = 72 J por encima de la cima, y un segmento azul de la curva a la recta bajo el carrito, su energía cinética ahí. Unos marcadores huecos sobre la recta, donde toca la curva cerca de los dos extremos de la pista, son los puntos de retorno.",
      caption:
        "Un carrito en una montaña rusa sobre su diagrama de energía. Al final de la unidad sabrás decir qué tan rápido va un cuerpo a partir de su energía cinética, cuánta energía potencial gravitatoria y elástica guarda y dónde está el cero, con qué rapidez llega al fondo de cualquier tobogán, dónde se da la vuelta, si pasa una colina y qué puntos de reposo son estables.",
    },
    "energy-conservation": {
      label: "Arriba, un valle visto de lado: una curva dibujada en magenta, rugosa en toda su extensión, con un carrito azul que sube por el lado derecho. Abajo, las energías del mismo carrito apiladas frente al tiempo durante 12 s: una banda naranja, su energía potencial gravitatoria, y una azul, su energía cinética, que se intercambian en cada oscilación y se encogen, mientras una banda magenta encima, la energía térmica, crece hasta ocuparlo casi todo. La cima de la pila se queda sobre una recta negra discontinua, la energía con la que empezó el carrito.",
      caption:
        "Un carrito en un valle rugoso sobre sus energías apiladas frente al tiempo. Al final de la unidad sabrás decir adónde va la energía que se lleva el rozamiento, por qué la energía se conserva aunque la energía mecánica no, cuánto se desliza un cuerpo antes de detenerse, cuándo lo sujeta el rozamiento en una pendiente, por qué una curva lo aprieta más y qué tan rápido convierte el rozamiento la energía en calor.",
    },
  },
} as const;

/** The pendulum: its phase portrait, swings in blue, the separatrix in ink (the unit's colours). */
function PendulumCover({ locale }: { locale: Locale }) {
  const tx = TEXT[locale]["simple-pendulum"];
  const p = plot(360, 220, { l: 8, r: 8, t: 10, b: 10 }, [-180, 180], [-9.6, 9.6]);
  const orbits = portrait([0.15, 0.45, 0.8, 1, 1.35]);
  const path = (line: readonly (readonly [number, number])[]) => p.line(line.map(([th, w]) => [th / DEG, w] as const));
  const top = Math.sqrt(2 * 1.35 * 2 * EARTH.g * EARTH.L) / EARTH.L;
  return (
    <svg viewBox="0 0 360 220" role="img" aria-label={tx.label} className="block h-auto w-full">
      <line x1={p.sx(-180)} x2={p.sx(180)} y1={f1(p.sy(0))} y2={f1(p.sy(0))} stroke={C.border} />
      <line x1={f1(p.sx(0))} x2={f1(p.sx(0))} y1={p.sy(9.6)} y2={p.sy(-9.6)} stroke={C.border} />
      {orbits.map((o) =>
        o.lines.map((line, i) => (
          <path key={`${o.fraction}-${i}`} d={path(line)} fill="none" stroke={o.kind === "separatrix" ? C.ink : C.blue} strokeWidth={o.kind === "separatrix" ? 2.5 : 1.75} />
        )),
      )}
      <Text x={p.sx(0)} y={p.sy(0)} size={13} anchor="middle" baseline="middle">
        {tx.swings}
      </Text>
      <Text x={p.sx(0)} y={p.sy(top) - 8} size={13} anchor="middle">
        {tx.spins}
      </Text>
      <Text x={p.sx(-150)} y={p.sy(0) - 12} size={13} anchor="start">
        {tx.separatrix}
      </Text>
    </svg>
  );
}

/** The Lorenz attractor: one trajectory from the side, in blue, with its three equilibria in ink. */
function LorenzCover({ locale }: { locale: Locale }) {
  return <LorenzCoverDrawing label={TEXT[locale]["lorenz-attractor"].label} />;
}

/** Taylor: sin x in ink and its polynomials in blue (the unit's colours), each reaching a little farther. */
function TaylorCover({ locale }: { locale: Locale }) {
  return <TaylorCoverDrawing label={TEXT[locale]["taylor-polynomials"].label} />;
}

/** Linear systems: the trace–determinant map with a small portrait in each region (the unit's colours). */
function LinearCover({ locale }: { locale: Locale }) {
  return <LinearCoverDrawing label={TEXT[locale]["linear-systems-plane"].label} />;
}

/** Lotka–Volterra: the example's closed orbits around the equilibrium where both live (the unit's colours). */
function LvCover({ locale }: { locale: Locale }) {
  return <LvCoverDrawing label={TEXT[locale]["lotka-volterra"].label} />;
}

/** Van der Pol: trajectories from inside and outside ending on the limit cycle (the unit's colours). */
function VdpCover({ locale }: { locale: Locale }) {
  return <VdpCoverDrawing label={TEXT[locale]["van-der-pol"].label} />;
}

/** Resonance: one spring's resonance curves for several dampings, with the lag of the lightest (the unit's colours). */
function ResonanceCover({ locale }: { locale: Locale }) {
  return <ResonanceCoverDrawing label={TEXT[locale].resonance.label} />;
}

/** SIR: epidemics from several starts, each peaking on the line s = 1/R₀ and ending where the theory says (the unit's colours). */
function SirCover({ locale }: { locale: Locale }) {
  return <SirCoverDrawing label={TEXT[locale].sir.label} />;
}

/** Matrices: one map moving the grid, the circle and the square, with its eigen-directions (the unit's colours). */
function MapsCover({ locale }: { locale: Locale }) {
  return <MapsCoverDrawing label={TEXT[locale]["linear-maps"].label} />;
}

/** The logistic map: its bifurcation diagram, from one value to chaos (the unit's blue). */
function LogisticCover({ locale }: { locale: Locale }) {
  return <LogisticCoverDrawing label={TEXT[locale]["logistic-map"].label} />;
}

/** Riemann sums: midpoint strips under x³ − 3x, adding above the axis and subtracting below (the unit's colours). */
function RiemannCover({ locale }: { locale: Locale }) {
  return <RiemannCoverDrawing label={TEXT[locale]["riemann-sums"].label} />;
}

/** Equilibria and linearization: trajectories settling in the two valleys, with the saddle's separatrices (the unit's colours). */
function WellCover({ locale }: { locale: Locale }) {
  return <WellCoverDrawing label={TEXT[locale]["equilibria-and-linearization"].label} />;
}

/** Orbits: a comet's ellipse through the inner planets, cut into sectors of equal time (the unit's colours). */
function OrbitCover({ locale }: { locale: Locale }) {
  return <OrbitCoverDrawing label={TEXT[locale]["orbits-and-keplers-laws"].label} />;
}

/** Coupled oscillators: the two masses on their springs above the exchange of their swings (the unit's colours). */
function CoupledCover({ locale }: { locale: Locale }) {
  return <CoupledCoverDrawing label={TEXT[locale]["coupled-oscillators-and-normal-modes"].label} />;
}

/** Waves on a string: a plucked string's two halves running apart above its harmonics (the unit's colours). */
function StringCover({ locale }: { locale: Locale }) {
  return <StringCoverDrawing label={TEXT[locale]["waves-on-a-string"].label} />;
}

/** Projectile motion: a fast ball's flight with drag beside its parabola without air, above its range for every angle (the unit's colours). */
function ProjectileCover({ locale }: { locale: Locale }) {
  return <ProjectileCoverDrawing label={TEXT[locale]["projectile-motion"].label} />;
}

/** Uniformly accelerated motion: the chase, positions above and velocities below (the unit's colours). */
function MotionCover({ locale }: { locale: Locale }) {
  return <MotionCoverDrawing label={TEXT[locale]["uniform-acceleration"].label} />;
}

/** Newton's laws: a pushed block with the forces on it, above the velocity of a block pushed and left to friction (the unit's colours). */
function NewtonCover({ locale }: { locale: Locale }) {
  return <NewtonCoverDrawing label={TEXT[locale]["newtons-laws"].label} />;
}

/** Mechanical work: a block dragged by a rope at an angle with its forces, beside the works of the rope and the friction, their sum and the change in kinetic energy (the unit's colours). */
function WorkCover({ locale }: { locale: Locale }) {
  return <WorkCoverDrawing label={TEXT[locale].work.label} />;
}

/** Kinetic and potential energy: the car on the coaster above its energy diagram. */
function EnergyCover({ locale }: { locale: Locale }) {
  return <EnergyCoverDrawing label={TEXT[locale]["kinetic-potential-energy"].label} />;
}

/** Conservation of energy: the car in the rough valley above its energies stacked against time. */
function ConservationCover({ locale }: { locale: Locale }) {
  return <ConservationCoverDrawing label={TEXT[locale]["energy-conservation"].label} />;
}

const COVERS: Partial<Record<string, (props: { locale: Locale }) => ReactNode>> = {
  "simple-pendulum": PendulumCover,
  "lorenz-attractor": LorenzCover,
  "taylor-polynomials": TaylorCover,
  "linear-systems-plane": LinearCover,
  "van-der-pol": VdpCover,
  "lotka-volterra": LvCover,
  resonance: ResonanceCover,
  sir: SirCover,
  "linear-maps": MapsCover,
  "riemann-sums": RiemannCover,
  "logistic-map": LogisticCover,
  "equilibria-and-linearization": WellCover,
  "orbits-and-keplers-laws": OrbitCover,
  "coupled-oscillators-and-normal-modes": CoupledCover,
  "waves-on-a-string": StringCover,
  "projectile-motion": ProjectileCover,
  "uniform-acceleration": MotionCover,
  "newtons-laws": NewtonCover,
  work: WorkCover,
  "kinetic-potential-energy": EnergyCover,
  "energy-conservation": ConservationCover,
};

const CAPTIONS: Partial<Record<string, Record<Locale, string>>> = Object.fromEntries(
  Object.keys(TEXT.en).map((id) => [id, { en: TEXT.en[id as keyof typeof TEXT.en].caption, es: TEXT.es[id as keyof typeof TEXT.es].caption }]),
);

/** The units that have a cover. */
export const COVER_UNITS = Object.keys(COVERS);

/** A unit's cover with its caption, or nothing for a unit without one. */
export function UnitCover({ unit, locale }: { unit: string; locale: Locale }) {
  const Draw = COVERS[unit];
  if (!Draw) return null;
  return (
    <figure className="rounded-2xl border border-border bg-surface p-3">
      <Draw locale={locale} />
      <figcaption className="mt-2 text-xs leading-relaxed text-muted">{CAPTIONS[unit]![locale]}</figcaption>
    </figure>
  );
}
