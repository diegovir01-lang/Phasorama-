import type { SimId } from "@phasorama/sims";

/**
 * The equation each laboratory integrates, shown above it (ADR-039), so that the reader knows exactly what the
 * controls change. `\p{…}` marks a quantity the controls set: a parameter of the schema or a value of the first
 * start. A test checks that every parameter and every start control appears marked, and nothing else; the
 * legend under the equation repeats the controls' own labels, so the marks never rest on color alone.
 */
export interface LabEquation {
  /** Display TeX, language-neutral. */
  tex: string;
  /** Each schema parameter, by key, and its symbol as marked in `tex`. */
  params: Record<string, string>;
  /** Each start control, by key, and its symbol as marked in `tex`. */
  initial: Record<string, string>;
}

export const LAB_EQUATIONS: Record<SimId, LabEquation> = {
  pendulum: {
    tex: String.raw`\begin{gathered} \ddot\theta = -\frac{\p{g}}{\p{L}}\,\sin\theta - \p{\gamma}\,\dot\theta \\ \theta(0) = \p{\theta_0}, \qquad \dot\theta(0) = \p{\omega(0)} \end{gathered}`,
    params: { g: "g", L: "L", gamma: String.raw`\gamma` },
    initial: { theta0: String.raw`\theta_0`, omega0: String.raw`\omega(0)` },
  },
  lorenz: {
    tex: String.raw`\begin{gathered} \dot x = \p{\sigma}\,(y - x) \\ \dot y = x\,(\p{\rho} - z) - y \\ \dot z = x y - \p{\beta}\, z \\ \text{A}: (\p{x_0},\ \p{y_0},\ \p{z_0}) \\ \text{B}: (\p{x_0} + 10^{\p{n}},\ \p{y_0},\ \p{z_0}) \end{gathered}`,
    params: { sigma: String.raw`\sigma`, rho: String.raw`\rho`, beta: String.raw`\beta`, separation: "n" },
    initial: { x0: "x_0", y0: "y_0", z0: "z_0" },
  },
  taylor: {
    tex: String.raw`T_{\p{n}}(x) = \sum_{k=0}^{\p{n}} \frac{\p{f}^{(k)}(\p{a})}{k!}\,(x - \p{a})^k`,
    params: { fn: "f", center: "a", order: "n" },
    initial: {},
  },
  "linear-maps": {
    tex: String.raw`\begin{gathered} A = \begin{pmatrix} \p{a} & \p{b} \\ \p{c} & \p{d} \end{pmatrix}, \qquad \mathbf v = \begin{pmatrix} \p{x_0} \\ \p{y_0} \end{pmatrix} \\ A\mathbf v = \p{x_0} \begin{pmatrix} \p{a} \\ \p{c} \end{pmatrix} + \p{y_0} \begin{pmatrix} \p{b} \\ \p{d} \end{pmatrix} \\ M(s) = (1 - s)\, I + s A, \qquad 0 \le s \le 1 \end{gathered}`,
    params: { a: "a", b: "b", c: "c", d: "d" },
    initial: { x0: "x_0", y0: "y_0" },
  },
  "coupled-oscillators": {
    tex: String.raw`\begin{gathered} \begin{aligned} \ddot x_1 &= -\p{\omega_0}^2 x_1 - \p{\kappa}\,(x_1 - x_2) - \p{\gamma}\,\dot x_1 \\ &\qquad + \p{F}\cos(\p{\omega}\, t) \\ \ddot x_2 &= -\p{\omega_0}^2 x_2 - \p{\kappa}\,(x_2 - x_1) - \p{\gamma}\,\dot x_2 \end{aligned} \\ \p{x_1(0)}, \quad \p{x_2(0)}, \qquad \dot x_1(0) = \dot x_2(0) = 0 \end{gathered}`,
    params: { omega0: String.raw`\omega_0`, kappa: String.raw`\kappa`, gamma: String.raw`\gamma`, force: "F", omega: String.raw`\omega` },
    initial: { x10: "x_1(0)", x20: "x_2(0)" },
  },
  "vibrating-string": {
    tex: String.raw`\begin{gathered} \frac{\partial^2 y}{\partial t^2} = \frac{\p{T}}{\p{\mu}}\,\frac{\partial^2 y}{\partial x^2} - \p{\gamma}\,\frac{\partial y}{\partial t} \\ y(0, t) = y(L, t) = 0, \qquad L = 1\ \text{m} \\ y(x, 0) = \p{y_0}(x), \qquad \frac{\partial y}{\partial t}(x, 0) = 0 \\[6pt] \p{y_0}(x) = \begin{cases} \p{A}\cos^2\dfrac{\pi s}{2w}, & |s| < w \\ 0, & |s| \ge w \end{cases} \\ s = x - \p{x_0}, \qquad w = \tfrac{L}{10} \\[4pt] \p{A}\,\min\!\Big(\frac{x}{\p{x_0}},\ \frac{L - x}{L - \p{x_0}}\Big), \qquad \p{A}\sin\frac{\p{n}\,\pi x}{L} \end{gathered}`,
    params: { tension: "T", density: String.raw`\mu`, gamma: String.raw`\gamma`, shape: "y_0", at: "x_0", n: "n", height: "A" },
    initial: {},
  },
  projectile: {
    tex: String.raw`\begin{gathered} \ddot x = -\p{D}\,\dot x, \qquad \ddot y = -\p{g} - \p{D}\,\dot y \\ \p{D} \in \Big\{ 0,\ \frac{\p{g}}{\p{v_t}},\ \frac{\p{g}\,v}{\p{v_t}^2} \Big\}, \qquad v = \sqrt{\dot x^2 + \dot y^2} \\ x(0) = 0, \qquad y(0) = \p{h_0} \\ \dot x(0) = \p{v_0}\cos\p{\theta}, \qquad \dot y(0) = \p{v_0}\sin\p{\theta} \end{gathered}`,
    params: { speed: "v_0", angle: String.raw`\theta`, height: "h_0", gravity: "g", law: "D", terminal: "v_t" },
    initial: {},
  },
  "accelerated-motion": {
    tex: String.raw`\begin{gathered} x = \p{x_0} + \p{v_0}\,t + \tfrac12\,\p{a}\,\tau^2 \\ v = \p{v_0} + \p{a}\,\tau, \qquad \tau = \max(0,\ t - \p{t_r}) \\[4pt] \p{\mathrm B}: \ x_{\mathrm B} = \p{x_{\mathrm B}(0)} + \p{v_{\mathrm B}(0)}\,t + \tfrac12\,\p{a_{\mathrm B}}\,t^2 \\[4pt] \p{v = 0 \Rightarrow a = 0} \\ 0 \le t \le \p{t_{\max}}, \qquad x \ge 0 \end{gathered}`,
    params: {
      x0: "x_0",
      v0: "v_0",
      a: "a",
      reaction: "t_r",
      stops: String.raw`v = 0 \Rightarrow a = 0`,
      second: String.raw`\mathrm B`,
      xB: String.raw`x_{\mathrm B}(0)`,
      vB: String.raw`v_{\mathrm B}(0)`,
      aB: String.raw`a_{\mathrm B}`,
      duration: String.raw`t_{\max}`,
    },
    initial: {},
  },
  "newton-block": {
    tex: String.raw`\begin{gathered} \p{m}\,a = F - \p{m}\,g \sin\p{\theta} + f \\ F = \p{F} \ \ (t < \p{T}), \qquad F = 0 \ \ (t \ge \p{T}) \\ N = \p{m}\,g \cos\p{\theta}, \qquad g = 9.81\ \mathrm{m/s^2} \\ v \ne 0\!: \ \ f = -\p{\mu_k}\,N \operatorname{sgn} v \\ v = 0\!: \ \ |f| \le \p{\mu_s}\,N \\[4pt] v(0) = \p{v_0}, \qquad 0 \le t \le \p{t_{\max}} \end{gathered}`,
    params: {
      m: "m",
      F: "F",
      push: "T",
      theta: String.raw`\theta`,
      muS: String.raw`\mu_s`,
      muK: String.raw`\mu_k`,
      v0: "v_0",
      duration: String.raw`t_{\max}`,
    },
    initial: {},
  },
  "work-block": {
    tex: String.raw`\begin{gathered} \p{m}\,a = F\cos\p{\varphi} - \p{m}\,g \sin\p{\theta} + F_e + f \\ F = \p{F} \ \ (\p{x_0} \le x < \p{x_0} + \p{L}) \\ F = 0 \ \ (x \notin [\p{x_0},\ \p{x_0} + \p{L})) \\ F_e = -\p{k}\,x \ \ (x < 0), \qquad F_e = 0 \ \ (x \ge 0) \\ N = \p{m}\,g \cos\p{\theta} - F \sin\p{\varphi}, \quad g = 9.81\ \mathrm{m/s^2} \\ v \ne 0\!: \ \ f = -\p{\mu_k}\,N \operatorname{sgn} v \\ v = 0\!: \ \ |f| \le \p{\mu_s}\,N \\[4pt] \textstyle\sum W = \tfrac12\,\p{m}\,v^2 - \tfrac12\,\p{m}\,\p{v_0}^2 \\[4pt] x(0) = \p{x_0}, \quad v(0) = \p{v_0}, \quad 0 \le t \le \p{t_{\max}} \end{gathered}`,
    params: {
      m: "m",
      F: "F",
      phi: String.raw`\varphi`,
      reach: "L",
      theta: String.raw`\theta`,
      muS: String.raw`\mu_s`,
      muK: String.raw`\mu_k`,
      k: "k",
      x0: "x_0",
      v0: "v_0",
      duration: String.raw`t_{\max}`,
    },
    initial: {},
  },
  "energy-track": {
    tex: String.raw`\begin{gathered} \p{m}\,\dot v = -\p{m}\,g \sin\alpha + F_e, \quad \dot x = v \cos\alpha \\ h(x) = \p{H}\,\p{\hat h}(x), \quad \tan\alpha = h'(x) \\ g = 9.81\ \mathrm{m/s^2} \\[4pt] x < 0\!: \ \ F_e = -\p{k}\,x, \quad U_e = \tfrac12\,\p{k}\,x^2 \\ x \ge 0\!: \ \ F_e = 0, \quad U_e = 0 \\[4pt] E = \tfrac12\,\p{m}\,v^2 + \p{m}\,g\,(h - \p{h_{\text{ref}}}) + U_e \\[4pt] x(0) = \p{x_0}, \quad v(0) = \p{v_0}, \quad 0 \le t \le \p{t_{\max}} \end{gathered}`,
    params: {
      track: String.raw`\hat h`,
      H: "H",
      m: "m",
      k: "k",
      x0: "x_0",
      v0: "v_0",
      href: String.raw`h_{\text{ref}}`,
      duration: String.raw`t_{\max}`,
    },
    initial: {},
  },
  "friction-track": {
    tex: String.raw`\begin{gathered} \p{m}\,\dot v = -\p{m}\,g \sin\alpha - f + F_e \\ \dot x = v \cos\alpha, \quad \tan\alpha = h'(x) \\ h(x) = \p{H}\,\p{\hat h}(x), \quad g = 9.81\ \mathrm{m/s^2} \\[4pt] \p{x_a} \le x \le \p{x_b}\!: \ \ f = \p{\mu}\,|N| \operatorname{sgn} v \\ N = \p{m}\,(g \cos\alpha + \kappa\, v^2), \quad \kappa = h'' \cos^3\alpha \\ x \notin [\p{x_a}, \p{x_b}]\!: \ \ f = 0 \\[4pt] x < 0\!: \ \ F_e = -\p{k}\,x, \quad U_e = \tfrac12\,\p{k}\,x^2 \\ x \ge 0\!: \ \ F_e = 0, \quad U_e = 0 \\[4pt] E = \tfrac12\,\p{m}\,v^2 + \p{m}\,g\,h + U_e, \quad \dot Q = f\,v \\[4pt] x(0) = \p{x_0}, \quad v(0) = \p{v_0}, \quad 0 \le t \le \p{t_{\max}} \end{gathered}`,
    params: {
      track: String.raw`\hat h`,
      H: "H",
      m: "m",
      k: "k",
      mu: String.raw`\mu`,
      xa: "x_a",
      xb: "x_b",
      x0: "x_0",
      v0: "v_0",
      duration: String.raw`t_{\max}`,
    },
    initial: {},
  },
  "double-well": {
    tex: String.raw`\begin{gathered} \dot x = y \\ \dot y = x - x^3 - \p{\gamma}\, y + \p{F} \\ (x(0),\ y(0)) = (\p{x_0},\ \p{y_0}) \end{gathered}`,
    params: { gamma: String.raw`\gamma`, force: "F" },
    initial: { x0: "x_0", y0: "y_0" },
  },
  orbits: {
    tex: String.raw`\begin{gathered} \ddot{\mathbf r} = -\frac{4\pi^2\,\p{M}}{r^3}\,\mathbf r \\ \mathbf r(0) = (\p{x_0},\ 0), \qquad \dot{\mathbf r}(0) = (\p{u_0},\ \p{v_0}) \end{gathered}`,
    params: { mass: "M" },
    initial: { x0: "x_0", u0: "u_0", v0: "v_0" },
  },
  "logistic-map": {
    tex: String.raw`\begin{gathered} x_{n+1} = \p{r}\, x_n\,(1 - x_n) \\ \text{A}: \p{x_0}, \qquad \text{B}: \p{x_0} + 10^{\p{k}} \end{gathered}`,
    params: { r: "r", separation: "k" },
    initial: { x0: "x_0" },
  },
  "linear-plane": {
    tex: String.raw`\begin{gathered} \begin{pmatrix} \dot x \\ \dot y \end{pmatrix} = \begin{pmatrix} \p{a} & \p{b} \\ \p{c} & \p{d} \end{pmatrix} \begin{pmatrix} x \\ y \end{pmatrix} \\ (x(0),\ y(0)) = (\p{x_0},\ \p{y_0}) \end{gathered}`,
    params: { a: "a", b: "b", c: "c", d: "d" },
    initial: { x0: "x_0", y0: "y_0" },
  },
  "van-der-pol": {
    tex: String.raw`\ddot x - \p{\mu}\,(1 - x^2)\,\dot x + x = 0`,
    params: { mu: String.raw`\mu` },
    initial: {},
  },
  "lotka-volterra": {
    tex: String.raw`\begin{gathered} \dot x = \p{\alpha}\, x \Big(1 - \frac{x}{\p{K}}\Big) - \p{\beta}\, x y - \p{f}\, x \\ \dot y = \p{\delta}\, x y - \p{\gamma}\, y - \p{f}\, y \\ (x(0),\ y(0)) = (\p{x_0},\ \p{y_0}) \end{gathered}`,
    params: { alpha: String.raw`\alpha`, beta: String.raw`\beta`, gamma: String.raw`\gamma`, delta: String.raw`\delta`, fishing: "f", growth: "K", capacity: "K" },
    initial: { x0: "x_0", y0: "y_0" },
  },
  "driven-oscillator": {
    tex: String.raw`\begin{gathered} \ddot x + \p{\gamma}\,\dot x + \p{\omega_0}^2\, x = \p{F}\cos(\p{\omega}\, t) \\ x(0) = \p{x_0}, \qquad \dot x(0) = \p{v_0} \end{gathered}`,
    params: { omega0: String.raw`\omega_0`, gamma: String.raw`\gamma`, force: "F", omega: String.raw`\omega` },
    initial: { x0: "x_0", v0: "v_0" },
  },
  riemann: {
    tex: String.raw`\begin{gathered} \int_a^b \p{f}(x)\,dx \approx S_{\p{n}} = h \sum_{i=0}^{\p{n}-1} \p{H_i} , \\ h = \frac{b - a}{\p{n}} , \qquad m_i = x_i + \frac{h}{2} , \\[6pt] \p{H_i} = f(x_i) ,\quad f(x_{i+1}) ,\quad f(m_i) , \\ \tfrac{1}{2}\big[f(x_i) + f(x_{i+1})\big] , \\ \tfrac{1}{6}\big[f(x_i) + 4 f(m_i) + f(x_{i+1})\big] \end{gathered}`,
    params: { fn: "f", rule: "H_i", n: "n" },
    initial: {},
  },
  sir: {
    tex: String.raw`\begin{gathered} \dot s = -\p{\beta}\, s\, i, \qquad \dot i = \p{\beta}\, s\, i - \p{\gamma}\, i \\ r = 1 - s - i \\ s(0) = \p{s_0}, \qquad i(0) = \p{i_0} \end{gathered}`,
    params: { beta: String.raw`\beta`, gamma: String.raw`\gamma` },
    initial: { s0: "s_0", i0: "i_0" },
  },
};
