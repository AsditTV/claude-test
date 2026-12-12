import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, Dices, Gavel, Hand, RotateCcw, Scale } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Screen, TopBar } from '../components/layout';
import { Avatar, Button, ConfirmModal } from '../components/ui';
import { useGame } from '../hooks/useGame';
import { pick } from '../utils/random';

type Step = 'ready' | 'countdown' | 'pick' | 'lot';

/**
 * Vote à main levée : personne ne touche au téléphone pendant le vote.
 * Compte à rebours → tout le monde pointe le suspect → on désigne le plus pointé.
 * Égalité : second vote entre les ex æquo, puis tirage au sort.
 */
export function HandVotePage() {
  const { game, eliminate, backToDiscussion } = useGame();
  const g = game!;
  const alive = useMemo(() => g.players.filter((p) => p.alive), [g]);
  const [round, setRound] = useState<1 | 2>(1);
  const [candidates, setCandidates] = useState<string[]>(alive.map((p) => p.id));
  const [step, setStep] = useState<Step>('ready');
  const [count, setCount] = useState(3);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?';

  useEffect(() => {
    if (step !== 'countdown') return;
    if (count === 0) {
      navigator.vibrate?.(120);
      const t = setTimeout(() => setStep('pick'), 900);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCount((c) => c - 1), 800);
    return () => clearTimeout(t);
  }, [step, count]);

  const start = () => {
    setSelected([]);
    setCount(3);
    setStep('countdown');
  };

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <Screen className="pb-6">
      <TopBar showQuit title={round === 1 ? `Main levée · Manche ${g.round}` : 'Second vote'} />
      <AnimatePresence mode="wait">
        <motion.section
          key={`${step}-${round}`}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.25 }}
          className="flex flex-1 flex-col"
        >
          {step === 'ready' && (
            <>
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                <div className="mb-6 grid h-24 w-24 place-items-center rounded-3xl bg-gradient-to-br from-amber-400 to-orange-600 text-night-950 shadow-2xl">
                  <Hand size={44} />
                </div>
                <h1 className="font-display text-3xl font-black">Vote à main levée</h1>
                <p className="mt-3 max-w-xs text-slate-400">
                  Posez le téléphone au milieu. Au signal, <b className="text-slate-100">tout le monde pointe du doigt</b> le joueur qu’il veut
                  éliminer, en même temps.
                </p>
                {round === 2 && (
                  <p className="mt-5 rounded-full bg-amber-400/10 px-4 py-2 text-sm text-amber-200">
                    Second vote entre {candidates.map(name).join(', ')}
                  </p>
                )}
              </div>
              <div className="grid gap-2">
                <Button size="xl" block icon={<Hand size={22} />} onClick={start} data-testid="hand-start">
                  LANCER LE COMPTE À REBOURS
                </Button>
                <Button variant="ghost" size="md" block onClick={() => setStep('pick')} data-testid="hand-skip">
                  Pas besoin, on a déjà voté
                </Button>
                {round === 1 && (
                  <Button variant="ghost" size="md" icon={<ArrowLeft size={16} />} onClick={backToDiscussion}>
                    Retour au débat
                  </Button>
                )}
              </div>
            </>
          )}

          {step === 'countdown' && (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <AnimatePresence mode="popLayout">
                <motion.p
                  key={count}
                  initial={{ scale: 2.2, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  className={`font-display leading-none font-black ${count === 0 ? 'text-gradient text-6xl' : 'text-[9rem] text-white'}`}
                >
                  {count === 0 ? 'POINTEZ !' : count}
                </motion.p>
              </AnimatePresence>
            </div>
          )}

          {step === 'pick' && (
            <>
              <div className="mb-5 pt-2 text-center">
                <h1 className="font-display text-3xl font-black">Qui a été le plus pointé ?</h1>
                <p className="mt-1 text-sm text-slate-400">Touchez-le. En cas d’égalité, touchez tous les ex æquo.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {candidates.map((id) => {
                  const on = selected.includes(id);
                  return (
                    <motion.button
                      key={id}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => toggle(id)}
                      aria-pressed={on}
                      data-testid={`hand-pick-${name(id)}`}
                      className={`relative flex flex-col items-center gap-2 rounded-2xl p-4 transition ${
                        on ? 'bg-rose-500/20 ring-2 ring-rose-400' : 'glass'
                      }`}
                    >
                      {on && (
                        <span className="absolute top-2 right-2 grid h-6 w-6 place-items-center rounded-full bg-rose-500 text-white">
                          <Check size={14} />
                        </span>
                      )}
                      <Avatar name={name(id)} size={52} />
                      <span className="w-full truncate font-display font-semibold">{name(id)}</span>
                    </motion.button>
                  );
                })}
              </div>
              <div className="mt-auto grid gap-2 pt-8">
                {selected.length <= 1 ? (
                  <Button
                    size="xl"
                    variant="danger"
                    block
                    icon={<Gavel size={22} />}
                    disabled={selected.length === 0}
                    onClick={() => setConfirm(true)}
                    data-testid="hand-eliminate"
                  >
                    {selected.length ? `ÉLIMINER ${name(selected[0]).toUpperCase()}` : 'TOUCHEZ UN JOUEUR'}
                  </Button>
                ) : round === 1 ? (
                  <Button
                    size="xl"
                    block
                    icon={<Scale size={22} />}
                    onClick={() => {
                      setCandidates(selected);
                      setRound(2);
                      setSelected([]);
                      setStep('ready');
                    }}
                    data-testid="hand-revote"
                  >
                    ÉGALITÉ : SECOND VOTE
                  </Button>
                ) : (
                  <Button size="xl" block icon={<Dices size={22} />} onClick={() => setStep('lot')} data-testid="hand-lot">
                    NOUVELLE ÉGALITÉ : TIRAGE AU SORT
                  </Button>
                )}
                <Button variant="ghost" size="md" block icon={<RotateCcw size={16} />} onClick={start}>
                  Refaire le compte à rebours
                </Button>
              </div>
            </>
          )}

          {step === 'lot' && <HandLottery ids={selected} name={name} onDone={(id) => eliminate(id, 'lot')} />}
        </motion.section>
      </AnimatePresence>

      <ConfirmModal
        open={confirm}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          eliminate(selected[0], 'direct');
        }}
        title={`Éliminer ${selected[0] ? name(selected[0]) : ''} ?`}
        confirmLabel="Éliminer"
        variant="danger"
      >
        Son rôle sera révélé à tout le monde.
      </ConfirmModal>
    </Screen>
  );
}

function HandLottery({ ids: initial, name, onDone }: { ids: string[]; name: (id: string) => string; onDone: (id: string) => void }) {
  const [ids] = useState(initial);
  const [idx, setIdx] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);
  useEffect(() => {
    const chosen = pick(ids);
    let i = 0;
    let delay = 70;
    let t: ReturnType<typeof setTimeout>;
    const spin = () => {
      i++;
      setIdx(i % ids.length);
      delay *= 1.12;
      if (delay > 420 && ids[i % ids.length] === chosen) return setWinner(chosen);
      t = setTimeout(spin, delay);
    };
    t = setTimeout(spin, delay);
    return () => clearTimeout(t);
  }, [ids]);
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <p className="mb-6 text-slate-400">Toujours égalité… le sort décide !</p>
        <motion.div key={ids[idx]} initial={{ scale: 0.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center">
          <Avatar name={name(ids[idx])} size={96} className={winner ? 'ring-4 ring-rose-400' : ''} />
          <h1 className="mt-4 font-display text-4xl font-black">{name(ids[idx])}</h1>
        </motion.div>
      </div>
      <Button size="xl" variant="danger" block disabled={!winner} onClick={() => winner && onDone(winner)} data-testid="hand-lot-confirm">
        {winner ? 'ÉLIMINER' : 'Tirage en cours…'}
      </Button>
    </>
  );
}
