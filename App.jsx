import React, { useState, useEffect, useCallback, useMemo } from "react";
import { TreePine, ClipboardList, Recycle, HelpCircle, Lightbulb, Check, X, ChevronRight, Sparkles, MapPin } from "lucide-react";

/* ---------------------------------------------------------
   Adaptador de armazenamento:
   - Dentro do Claude, usa window.storage (partilhado entre escolas).
   - Fora do Claude (ex: publicado no Vercel), usa localStorage do
     navegador como alternativa, para a app nunca deixar de funcionar.
     Aviso: fora do Claude, os dados ficam guardados só neste
     dispositivo/navegador, não são partilhados com outras escolas,
     a não ser que se ligue uma base de dados real (ex: Supabase).
--------------------------------------------------------- */
const hasClaudeStorage = typeof window !== "undefined" && !!window.storage;

const storage = hasClaudeStorage
  ? window.storage
  : {
      async get(key) {
        if (typeof window === "undefined") throw new Error("sem window");
        const raw = window.localStorage.getItem("moamba-ambiental:" + key);
        if (raw === null) throw new Error("chave não encontrada");
        return { key, value: raw };
      },
      async set(key, value) {
        if (typeof window === "undefined") throw new Error("sem window");
        window.localStorage.setItem("moamba-ambiental:" + key, value);
        return { key, value };
      },
    };


/* ---------------------------------------------------------
   Painel Ambiental de Moamba
   Design tokens
   Cor:   pergaminho #F2E9D8 · calha #16281F · terra #B5502E ·
          folha #4C7A3D · sol #E0A93A · rio #1B5E63 · tinta #23201B
   Tipo:  display = grotesk pesado, maiúsculas, tracking apertado
          dados   = monospace tabular (como um livro de registo)
   Assinatura: anéis de árvore como indicador de progresso
--------------------------------------------------------- */

const COLORS = {
  paper: "#F2E9D8",
  paperDark: "#E8DCC4",
  rail: "#16281F",
  railLight: "#20362A",
  terra: "#B5502E",
  folha: "#4C7A3D",
  sol: "#E0A93A",
  rio: "#1B5E63",
  ink: "#23201B",
};

const TARGETS = {
  arvores: 37800,
  pessoas: 12000,
  contentores: 192,
  campanhas: 12,
};

const DEFAULT_COUNTERS = { arvores: 0, pessoas: 0, contentores: 0, campanhas: 0 };

const ESCOLAS_POSTO = ["Moamba-Sede", "Ressano Garcia", "Sábiè"];

function num(n) {
  return new Intl.NumberFormat("pt-PT").format(Math.round(n));
}

/* ---------------- Persistent shared state ---------------- */

function useSharedCounters() {
  const [counters, setCounters] = useState(DEFAULT_COUNTERS);
  const [log, setLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  const load = useCallback(async () => {
    try {
      const c = await storage.get("counters", true);
      setCounters(c ? JSON.parse(c.value) : DEFAULT_COUNTERS);
    } catch {
      setCounters(DEFAULT_COUNTERS);
    }
    try {
      const l = await storage.get("log", true);
      setLog(l ? JSON.parse(l.value) : []);
    } catch {
      setLog([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const registar = useCallback(
    async (escola, tipo, valor) => {
      const next = { ...counters, [tipo]: (counters[tipo] || 0) + valor };
      const entry = { escola, tipo, valor, quando: new Date().toISOString() };
      const nextLog = [entry, ...log].slice(0, 40);
      setCounters(next);
      setLog(nextLog);
      try {
        await storage.set("counters", JSON.stringify(next), true);
        await storage.set("log", JSON.stringify(nextLog), true);
      } catch (e) {
        setErr("Não foi possível guardar. Tenta novamente.");
      }
    },
    [counters, log]
  );

  return { counters, log, loading, err, registar, reload: load };
}

/* ---------------- Signature: tree-ring progress ---------------- */

function TreeRing({ value, target, label, unit, size = 220 }) {
  const pct = Math.max(0, Math.min(1, value / target));
  const r = size / 2 - 14;
  const c = 2 * Math.PI * r;
  const rings = [0.32, 0.46, 0.6, 0.74, 0.88].map((f) => r * f);

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {rings.map((rr, i) => (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={rr}
            fill="none"
            stroke={COLORS.ink}
            strokeOpacity={0.08 + i * 0.015}
            strokeWidth={1}
          />
        ))}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={COLORS.paperDark}
          strokeWidth={12}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={COLORS.folha}
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.4,0,.2,1)" }}
        />
        <text
          x="50%"
          y="46%"
          textAnchor="middle"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize={size * 0.145}
          fontWeight="700"
          fill={COLORS.ink}
        >
          {num(value)}
        </text>
        <text
          x="50%"
          y="58%"
          textAnchor="middle"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize={size * 0.052}
          fill={COLORS.ink}
          opacity={0.6}
        >
          de {num(target)} {unit}
        </text>
      </svg>
      <div
        className="mt-2 text-xs font-bold tracking-[0.18em] uppercase"
        style={{ color: COLORS.ink }}
      >
        {label}
      </div>
      <div className="text-[11px] font-mono opacity-60" style={{ color: COLORS.ink }}>
        {Math.round(pct * 100)}% da meta do Ano 1
      </div>
    </div>
  );
}

/* ---------------- Torn-edge section header ---------------- */

function TornHeader({ eyebrow, title, children }) {
  return (
    <div className="mb-6">
      <div
        className="h-3"
        style={{
          background: COLORS.rail,
          clipPath:
            "polygon(0% 100%,3% 0%,7% 100%,11% 0%,15% 100%,19% 0%,23% 100%,27% 0%,31% 100%,35% 0%,39% 100%,43% 0%,47% 100%,51% 0%,55% 100%,59% 0%,63% 100%,67% 0%,71% 100%,75% 0%,79% 100%,83% 0%,87% 100%,91% 0%,95% 100%,99% 0%,100% 100%)",
        }}
      />
      <div className="px-1 pt-3">
        {eyebrow && (
          <div
            className="text-[11px] font-bold tracking-[0.24em] uppercase mb-1"
            style={{ color: COLORS.terra }}
          >
            {eyebrow}
          </div>
        )}
        <h1
          className="text-2xl sm:text-3xl font-black tracking-tight uppercase"
          style={{ color: COLORS.ink }}
        >
          {title}
        </h1>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Views ---------------- */

function Dashboard({ counters, log, loading }) {
  const stats = [
    { key: "pessoas", label: "Pessoas sensibilizadas", unit: "pessoas", color: COLORS.rio },
    { key: "contentores", label: "Contentores instalados", unit: "unid.", color: COLORS.sol },
    { key: "campanhas", label: "Campanhas de limpeza", unit: "campanhas", color: COLORS.terra },
  ];
  return (
    <div>
      <TornHeader eyebrow="Distrito de Moamba · Ano 1" title="Painel do Plano Ambiental">
        <p className="mt-2 max-w-xl text-sm opacity-80" style={{ color: COLORS.ink }}>
          Progresso partilhado dos 86 Clubes Ambientais rumo às metas do Plano Distrital de
          Educação e Sensibilização Ambiental (2027–2029).
        </p>
      </TornHeader>

      <div className="grid md:grid-cols-[auto,1fr] gap-8 items-start">
        <div
          className="rounded-2xl p-6 flex justify-center"
          style={{ background: "#fff", border: `1px solid ${COLORS.paperDark}` }}
        >
          {loading ? (
            <div className="w-[220px] h-[220px] flex items-center justify-center text-sm opacity-50">
              A carregar…
            </div>
          ) : (
            <TreeRing value={counters.arvores} target={TARGETS.arvores} label="Árvores plantadas" unit="árvores" />
          )}
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          {stats.map((s) => {
            const val = counters[s.key] || 0;
            const target = TARGETS[s.key];
            const pct = Math.min(100, Math.round((val / target) * 100));
            return (
              <div
                key={s.key}
                className="rounded-xl p-4"
                style={{ background: "#fff", border: `1px solid ${COLORS.paperDark}` }}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider opacity-60 mb-1">
                  {s.label}
                </div>
                <div className="font-mono text-2xl font-bold tabular-nums" style={{ color: COLORS.ink }}>
                  {num(val)}
                  <span className="text-xs font-normal opacity-50"> / {num(target)}</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full overflow-hidden" style={{ background: COLORS.paperDark }}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, background: s.color, transition: "width 700ms ease" }}
                  />
                </div>
              </div>
            );
          })}

          <div className="sm:col-span-3 rounded-xl p-4" style={{ background: COLORS.rail }}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/60 mb-2">
              Registos recentes
            </div>
            {log.length === 0 ? (
              <div className="text-white/50 text-sm font-mono">
                Ainda sem registos — sê a primeira escola a registar uma actividade.
              </div>
            ) : (
              <ul className="space-y-1.5 max-h-40 overflow-auto pr-2">
                {log.slice(0, 8).map((e, i) => (
                  <li key={i} className="text-sm font-mono text-white/85 flex justify-between gap-3">
                    <span className="truncate">
                      <MapPin size={12} className="inline mr-1 -mt-0.5" style={{ color: COLORS.sol }} />
                      {e.escola}
                    </span>
                    <span className="opacity-60 whitespace-nowrap">
                      +{num(e.valor)} {LABELS[e.tipo]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const LABELS = {
  arvores: "árvores",
  pessoas: "pessoas",
  contentores: "contentores",
  campanhas: "campanhas",
};

function RegisterForm({ registar }) {
  const [escola, setEscola] = useState("");
  const [posto, setPosto] = useState(ESCOLAS_POSTO[0]);
  const [tipo, setTipo] = useState("arvores");
  const [valor, setValor] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const v = parseInt(valor, 10);
    if (!escola.trim() || !v || v <= 0) return;
    await registar(`${escola.trim()} (${posto})`, tipo, v);
    setDone(true);
    setValor("");
    setTimeout(() => setDone(false), 2500);
  };

  return (
    <div className="max-w-lg">
      <TornHeader eyebrow="Ficha rápida de campo" title="Registar Actividade">
        <p className="mt-2 text-sm opacity-80" style={{ color: COLORS.ink }}>
          Regista aqui o que o teu Clube Ambiental fez esta semana. O total soma-se ao painel
          do distrito, visível a todas as escolas.
        </p>
      </TornHeader>

      <form
        onSubmit={submit}
        className="rounded-2xl p-6 space-y-4"
        style={{ background: "#fff", border: `1px solid ${COLORS.paperDark}` }}
      >
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider opacity-60 mb-1">
            Escola
          </label>
          <input
            value={escola}
            onChange={(e) => setEscola(e.target.value)}
            placeholder="Ex: EPC de Ressano Garcia"
            className="w-full rounded-lg px-3 py-2 font-mono text-sm outline-none focus:ring-2"
            style={{ border: `1px solid ${COLORS.paperDark}`, background: COLORS.paper, ringColor: COLORS.folha }}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider opacity-60 mb-1">
            Posto administrativo
          </label>
          <div className="flex gap-2 flex-wrap">
            {ESCOLAS_POSTO.map((p) => (
              <button
                type="button"
                key={p}
                onClick={() => setPosto(p)}
                className="px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wide transition"
                style={{
                  background: posto === p ? COLORS.folha : COLORS.paper,
                  color: posto === p ? "#fff" : COLORS.ink,
                  border: `1px solid ${posto === p ? COLORS.folha : COLORS.paperDark}`,
                }}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider opacity-60 mb-1">
            O que estás a registar?
          </label>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(LABELS).map(([key, lbl]) => (
              <button
                type="button"
                key={key}
                onClick={() => setTipo(key)}
                className="px-3 py-2 rounded-lg text-sm font-bold capitalize transition text-left"
                style={{
                  background: tipo === key ? COLORS.ink : COLORS.paper,
                  color: tipo === key ? "#fff" : COLORS.ink,
                  border: `1px solid ${tipo === key ? COLORS.ink : COLORS.paperDark}`,
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider opacity-60 mb-1">
            Quantidade
          </label>
          <input
            type="number"
            min="1"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="0"
            className="w-full rounded-lg px-3 py-2 font-mono text-sm outline-none"
            style={{ border: `1px solid ${COLORS.paperDark}`, background: COLORS.paper }}
          />
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-lg font-black uppercase tracking-wider text-sm text-white flex items-center justify-center gap-2 transition active:scale-[0.98]"
          style={{ background: COLORS.terra }}
        >
          Registar actividade <ChevronRight size={16} />
        </button>

        {done && (
          <div
            className="flex items-center gap-2 text-sm font-bold rounded-lg px-3 py-2"
            style={{ background: "#EAF3E7", color: COLORS.folha }}
          >
            <Check size={16} /> Registado! Obrigado pelo teu contributo.
          </div>
        )}

        <p className="text-[11px] opacity-50 leading-relaxed">
          Nota: os registos são visíveis a todas as escolas do distrito no Painel — usa o nome
          da escola, não dados pessoais dos alunos.
        </p>
      </form>
    </div>
  );
}

const BINS = [
  { id: "naoReciclavel", label: "Não Reciclável", color: "#5B5B5B" },
  { id: "plastico", label: "Plástico", color: "#C0392B" },
  { id: "metal", label: "Metal", color: "#D9A017" },
  { id: "vidro", label: "Vidro", color: "#3E7D3A" },
  { id: "organico", label: "Orgânico", color: "#7A5230" },
];

const ITEMS = [
  { emoji: "🍌", nome: "Casca de banana", bin: "organico" },
  { emoji: "🍾", nome: "Garrafa de vidro", bin: "vidro" },
  { emoji: "🥫", nome: "Lata de conserva", bin: "metal" },
  { emoji: "🛍️", nome: "Saco de plástico", bin: "plastico" },
  { emoji: "🧦", nome: "Meia velha", bin: "naoReciclavel" },
  { emoji: "🥤", nome: "Copo de plástico", bin: "plastico" },
  { emoji: "🪫", nome: "Pilha usada", bin: "metal" },
  { emoji: "🍎", nome: "Resto de fruta", bin: "organico" },
  { emoji: "🧻", nome: "Papel higiénico usado", bin: "naoReciclavel" },
  { emoji: "🍶", nome: "Frasco de vidro", bin: "vidro" },
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function RecyclingGame() {
  const [order, setOrder] = useState(() => shuffle(ITEMS));
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState(null);

  const current = order[idx];
  const finished = idx >= order.length;

  const choose = (binId) => {
    if (feedback) return;
    const correct = binId === current.bin;
    setFeedback(correct ? "certo" : "errado");
    if (correct) setScore((s) => s + 1);
    setTimeout(() => {
      setFeedback(null);
      setIdx((i) => i + 1);
    }, 700);
  };

  const restart = () => {
    setOrder(shuffle(ITEMS));
    setIdx(0);
    setScore(0);
    setFeedback(null);
  };

  return (
    <div className="max-w-2xl">
      <TornHeader eyebrow="Jogo dos 5 Ecopontos" title="Onde vai este lixo?">
        <p className="mt-2 text-sm opacity-80" style={{ color: COLORS.ink }}>
          Igual aos ecopontos do projecto ADEC–BYLA: separa cada resíduo no contentor certo.
        </p>
      </TornHeader>

      {!finished ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "#fff", border: `1px solid ${COLORS.paperDark}` }}>
          <div className="text-xs font-mono opacity-50 mb-4">
            {idx + 1} / {order.length} · Pontos: {score}
          </div>
          <div
            className="text-7xl mb-3 inline-block transition-transform"
            style={{ transform: feedback === "errado" ? "translateX(-4px)" : "none" }}
          >
            {current.emoji}
          </div>
          <div className="font-black uppercase tracking-wide text-lg mb-6" style={{ color: COLORS.ink }}>
            {current.nome}
          </div>

          <div className="grid grid-cols-5 gap-2">
            {BINS.map((b) => (
              <button
                key={b.id}
                onClick={() => choose(b.id)}
                className="rounded-xl py-4 px-1 text-white text-[11px] font-bold uppercase tracking-tight leading-tight transition active:scale-95"
                style={{ background: b.color }}
              >
                {b.label}
              </button>
            ))}
          </div>

          {feedback && (
            <div
              className="mt-4 flex items-center justify-center gap-2 font-bold"
              style={{ color: feedback === "certo" ? COLORS.folha : COLORS.terra }}
            >
              {feedback === "certo" ? <Check size={18} /> : <X size={18} />}
              {feedback === "certo" ? "Correcto!" : `Vai para: ${BINS.find((b) => b.id === current.bin).label}`}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl p-10 text-center" style={{ background: COLORS.rail }}>
          <Sparkles className="mx-auto mb-3" style={{ color: COLORS.sol }} size={32} />
          <div className="text-white font-mono text-3xl font-bold mb-1">
            {score} / {order.length}
          </div>
          <div className="text-white/70 mb-6 text-sm">
            {score === order.length ? "Pontuação perfeita — és um verdadeiro Pequeno Ambientalista!" : "Boa! Continua a praticar a separação de resíduos."}
          </div>
          <button
            onClick={restart}
            className="px-5 py-2.5 rounded-full font-bold uppercase text-xs tracking-wider"
            style={{ background: COLORS.sol, color: COLORS.ink }}
          >
            Jogar novamente
          </button>
        </div>
      )}
    </div>
  );
}

const QUIZ = [
  { q: "Posso deitar lixo no chão se não houver ninguém a ver.", a: false },
  { q: "As árvores ajudam a limpar o ar que respiramos.", a: true },
  { q: "A água dos rios é infinita e nunca se pode poluir.", a: false },
  { q: "O fogo descontrolado pode destruir árvores e animais.", a: true },
  { q: "Separar o lixo em orgânico e reciclável ajuda o ambiente.", a: true },
  { q: "As abelhas são importantes para as plantas crescerem.", a: true },
];

function Quiz() {
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState(null);
  const done = i >= QUIZ.length;

  const answer = (val) => {
    if (picked !== null) return;
    setPicked(val);
    if (val === QUIZ[i].a) setScore((s) => s + 1);
    setTimeout(() => {
      setPicked(null);
      setI((n) => n + 1);
    }, 650);
  };

  const restart = () => {
    setI(0);
    setScore(0);
    setPicked(null);
  };

  return (
    <div className="max-w-xl">
      <TornHeader eyebrow="Verdadeiro ou falso" title="Quiz Ambiental" />
      {!done ? (
        <div className="rounded-2xl p-8" style={{ background: "#fff", border: `1px solid ${COLORS.paperDark}` }}>
          <div className="text-xs font-mono opacity-50 mb-4">
            Pergunta {i + 1} / {QUIZ.length}
          </div>
          <div className="text-lg font-bold mb-6 leading-snug" style={{ color: COLORS.ink }}>
            {QUIZ[i].q}
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => answer(true)}
              className="flex-1 py-3 rounded-lg font-black uppercase tracking-wide text-white"
              style={{ background: picked === null ? COLORS.folha : picked === true ? (QUIZ[i].a ? COLORS.folha : COLORS.terra) : COLORS.folha, opacity: picked !== null && picked !== true ? 0.4 : 1 }}
            >
              Verdadeiro
            </button>
            <button
              onClick={() => answer(false)}
              className="flex-1 py-3 rounded-lg font-black uppercase tracking-wide text-white"
              style={{ background: picked === null ? COLORS.terra : picked === false ? (!QUIZ[i].a ? COLORS.folha : COLORS.terra) : COLORS.terra, opacity: picked !== null && picked !== false ? 0.4 : 1 }}
            >
              Falso
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl p-10 text-center" style={{ background: COLORS.rail }}>
          <div className="text-white font-mono text-3xl font-bold mb-1">{score} / {QUIZ.length}</div>
          <div className="text-white/70 mb-6 text-sm">Resultado do teu Quiz Ambiental</div>
          <button
            onClick={restart}
            className="px-5 py-2.5 rounded-full font-bold uppercase text-xs tracking-wider"
            style={{ background: COLORS.sol, color: COLORS.ink }}
          >
            Tentar novamente
          </button>
        </div>
      )}
    </div>
  );
}

const TIPS = [
  "Fecha bem a torneira depois de a usar — uma fuga pode desperdiçar mais de 100 copos de água por dia.",
  "Um saco de plástico pode demorar mais de 100 anos a desaparecer da natureza.",
  "Plantar uma árvore nativa ajuda mais o solo e os animais locais do que uma espécie estranha à região.",
  "Antes de acender fogo para limpar um terreno, avisa sempre um adulto e cria uma faixa de protecção à volta.",
  "As abelhas polinizam muitas das frutas que comemos — evita destruir os seus ninhos.",
  "Separar o lixo em casa facilita imenso o trabalho de reciclagem depois.",
  "Uma árvore adulta pode produzir oxigénio suficiente para duas pessoas respirarem durante um ano.",
  "Reutilizar uma garrafa de vidro é melhor para o ambiente do que deitá-la fora.",
];

function Tips() {
  const [i, setI] = useState(0);
  return (
    <div className="max-w-xl">
      <TornHeader eyebrow="Uma dica por dia" title="Dicas Ambientais" />
      <div
        className="rounded-2xl p-10 relative overflow-hidden"
        style={{ background: COLORS.folha }}
      >
        <Lightbulb className="absolute -right-4 -top-4 opacity-20" size={120} color="#fff" />
        <div className="relative text-white text-xl font-medium leading-relaxed min-h-[96px]">
          {TIPS[i]}
        </div>
        <button
          onClick={() => setI((n) => (n + 1) % TIPS.length)}
          className="relative mt-6 px-5 py-2.5 rounded-full font-bold uppercase text-xs tracking-wider flex items-center gap-2"
          style={{ background: COLORS.sol, color: COLORS.ink }}
        >
          Próxima dica <ChevronRight size={14} />
        </button>
      </div>
      <div className="mt-3 text-xs font-mono opacity-50">
        {i + 1} / {TIPS.length}
      </div>
    </div>
  );
}

/* ---------------- Shell ---------------- */

const NAV = [
  { id: "painel", label: "Painel", icon: TreePine },
  { id: "registar", label: "Registar", icon: ClipboardList },
  { id: "jogo", label: "Jogo", icon: Recycle },
  { id: "quiz", label: "Quiz", icon: HelpCircle },
  { id: "dicas", label: "Dicas", icon: Lightbulb },
];

export default function App() {
  const [tab, setTab] = useState("painel");
  const { counters, log, loading, registar } = useSharedCounters();

  return (
    <div className="min-h-screen flex flex-col sm:flex-row" style={{ background: COLORS.paper }}>
      {/* Rail */}
      <div
        className="sm:w-56 sm:min-h-screen flex sm:flex-col justify-between sm:justify-start p-4 sm:p-6 order-2 sm:order-1"
        style={{ background: COLORS.rail }}
      >
        <div className="hidden sm:block mb-10">
          <div className="text-white font-black text-lg uppercase tracking-tight leading-none">
            Clube
            <br />
            Ambiental
          </div>
          <div className="text-white/50 text-[11px] font-mono mt-1">Distrito de Moamba</div>
        </div>

        <nav className="flex sm:flex-col gap-1 w-full justify-around sm:justify-start">
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = tab === n.id;
            return (
              <button
                key={n.id}
                onClick={() => setTab(n.id)}
                className="flex sm:flex-row flex-col items-center gap-1 sm:gap-2 px-2 sm:px-3 py-2 rounded-lg transition text-[11px] sm:text-sm font-bold uppercase tracking-wide"
                style={{
                  background: active ? COLORS.railLight : "transparent",
                  color: active ? COLORS.sol : "rgba(255,255,255,0.6)",
                }}
              >
                <Icon size={18} />
                {n.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden sm:block mt-auto pt-6 text-white/30 text-[10px] font-mono leading-relaxed">
          Plano Distrital de Educação
          <br />e Sensibilização Ambiental
          <br />
          2027–2029 · ADEC
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 order-1 sm:order-2 p-5 sm:p-10">
        {!hasClaudeStorage && (
          <div
            className="mb-5 rounded-lg px-4 py-2.5 text-xs font-mono flex items-center gap-2"
            style={{ background: "#FBE9D9", color: COLORS.terra, border: `1px solid ${COLORS.terra}` }}
          >
            ⚠ Modo local: os dados do Painel/Registar ficam guardados só neste navegador, não são
            partilhados com outras escolas.
          </div>
        )}
        {tab === "painel" && <Dashboard counters={counters} log={log} loading={loading} />}
        {tab === "registar" && <RegisterForm registar={registar} />}
        {tab === "jogo" && <RecyclingGame />}
        {tab === "quiz" && <Quiz />}
        {tab === "dicas" && <Tips />}
      </div>
    </div>
  );
}
