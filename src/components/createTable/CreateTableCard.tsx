import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BettingLimit, GameVariant } from "@block52/poker-vm-sdk";
import { hasContent, hasElements, hasValue } from "@block52/ui-sdk/helpers";
import { BLIND_LEVELS, SNG_BLINDS } from "@block52/poker-ui-core/constants/blindLevels";
import { BLIND_STRUCTURE_CHOICES, choiceUsesFormBlinds, type BlindStructureChoice } from "@block52/poker-ui-core/utils/blindStructureChoice";
import { bettingLimitLabel } from "@block52/poker-ui-core/utils/gameFormatUtils";
import type { AnteFormState } from "@block52/poker-ui-core/utils/anteRule";
import type { BlindLevelRow } from "@block52/poker-ui-core/utils/blindStructureChoice";
import { BlindPreviewTable, CustomBlindStructureInput } from "../BlindStructureFields";
import { ANTE_PERCENT_QUICK_CHOICES, describeAnteForm } from "@block52/poker-ui-core/utils/anteRule";
import { CREATE_GAME_TYPES, createGameTypeLabel, type CreateGameType } from "../../utils/createGameType";
import { LATE_REGISTRATION_LEVEL_OPTIONS, localDateTimeToUnixSeconds } from "../../utils/scheduledSng";
import {
    ANTE_START_LEVELS,
    CASH_BUY_IN_PRESETS,
    ENTRY_OPTIONS,
    FEATURED_STAKES_COUNT,
    LEVEL_TIME_OPTIONS,
    SEAT_OPTIONS,
    STACK_OPTIONS,
    STEP_QUESTION,
    answeredSteps,
    createTableStepList,
    formatDollars,
    formatStakes,
    isStartInFuture,
    minPlayerOptions,
    nextStep,
    previousStep,
    seatNickname,
    splitChoiceLabel,
    splitFeatured,
    stepProgress,
    type CreateTableStep,
    type StepListInput
} from "../../utils/createTableSteps";
import { stepAnswer, summaryRows, summaryTitle, type CreateTableValues } from "../../utils/createTableSummary";
import styles from "./CreateTableCard.module.css";

/** Setters for every value the card picks. */
export interface CreateTableSetters {
    type: (type: CreateGameType) => void;
    variant: (variant: GameVariant) => void;
    limit: (limit: BettingLimit) => void;
    stakesIndex: (index: number) => void;
    maxPlayers: (n: number) => void;
    minPlayers: (n: number) => void;
    buyIn: (minBB: number, maxBB: number) => void;
    seats: (n: number) => void;
    startLocal: (value: string) => void;
    tournamentMinPlayers: (n: number) => void;
    lateRegLevels: (n: number) => void;
    entry: (dollars: number) => void;
    stack: (chips: number) => void;
    structure: (choice: BlindStructureChoice) => void;
    openingBlindsIndex: (index: number) => void;
    levelMinutes: (minutes: number) => void;
    ante: (form: AnteFormState) => void;
    rawName: (text: string) => void;
    customStructureText: (text: string) => void;
}

export interface CreateTableCardProps {
    values: CreateTableValues;
    set: CreateTableSetters;
    /** The limits the chosen game can be created with. */
    limits: BettingLimit[];
    /** The name as typed (values.name is the chain's form of it). */
    rawName: string;
    nameError: string | null | undefined;
    nameFeeUsd: number;
    insufficientForName: boolean;
    customStructureText: string;
    structureError: string | undefined;
    anteControlsDisabled: boolean;
    customAntes: boolean;
    blindPreviewRows: BlindLevelRow[];
    /** Cash buy-in in dollars, worked out from the big blinds. */
    buyInRange: { min: number; max: number };
    /** "$20.00", or "—" when the chain can't price it. */
    feeText: string;
    /** Shown on the summary when the wallet can't cover the fee (and name). */
    shortfall: string | null;
    errors: string[];
    creating: boolean;
    createDisabled: boolean;
    onCreate: () => void;
    onClose: () => void;
}

/** Curved back arrow. */
const BackIcon: React.FC = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 14 4 9l5-5" />
        <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
);

/**
 * Create table, one question at a time (ui#1039). Tapping a pill answers the
 * question and slides straight to the next one; ↶ goes back a step and the
 * answers along the top jump back to theirs. The last step is a summary with
 * Create game and Cancel.
 */
export const CreateTableCard: React.FC<CreateTableCardProps> = props => {
    const { values: v, set } = props;
    const [step, setStep] = useState<CreateTableStep>("type");
    const [direction, setDirection] = useState<"forward" | "back">("forward");
    const [moreStakes, setMoreStakes] = useState(false);
    const nameInput = useRef<HTMLInputElement>(null);

    const listInput: StepListInput = {
        type: v.type,
        hasLimitChoice: props.limits.length > 1,
        structureUsesFormBlinds: choiceUsesFormBlinds(v.structure),
        structureIsCustom: v.structure === "custom"
    };
    const steps = createTableStepList(listInput);
    const back = previousStep(steps, step);
    const answered = answeredSteps(steps, step);

    /** Answer the current step and move on; `changes` says how the answer reshapes the questions. */
    const advance = (changes: Partial<StepListInput> = {}) => {
        setDirection("forward");
        setStep(nextStep(createTableStepList({ ...listInput, ...changes }), step));
    };
    const goTo = (target: CreateTableStep) => {
        setDirection("back");
        setStep(target);
    };

    useEffect(() => {
        if (step === "name") nameInput.current?.focus();
    }, [step]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") props.onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [props]);

    const stakes = useMemo(() => splitFeatured(BLIND_LEVELS.map((level, index) => ({ level, index })), FEATURED_STAKES_COUNT), []);
    const startSeconds = localDateTimeToUnixSeconds(v.startLocal);
    const startOk = isStartInFuture(startSeconds, Math.floor(Date.now() / 1000));
    const nameOk = !hasValue(props.nameError) && !props.insufficientForName;

    const pill = (key: React.Key, label: React.ReactNode, selected: boolean, onPick: () => void, sub?: string, testId?: string) => (
        <button key={key} type="button" className={`${styles.pill} ${selected ? styles.selected : ""}`} onClick={onPick} aria-pressed={selected} data-testid={testId}>
            <span className={styles.pillLabel}>{label}</span>
            {hasContent(sub) ? <span className={styles.pillSub}>{sub}</span> : null}
        </button>
    );
    const bubble = (n: number, selected: boolean, onPick: () => void, sub?: string) => (
        <button key={n} type="button" className={`${styles.bubble} ${selected ? styles.selected : ""}`} onClick={onPick} aria-pressed={selected} data-testid={`bubble-${n}`}>
            <span>{n}</span>
            {hasContent(sub) ? <em>{sub}</em> : null}
        </button>
    );
    const continueButton = (enabled: boolean, label = "Continue") => (
        <button type="button" className={styles.continue} disabled={!enabled} onClick={() => advance()} data-testid="create-continue">
            {label} <span aria-hidden="true">→</span>
        </button>
    );

    const body = (() => {
        switch (step) {
            case "type":
                return (
                    <div className={styles.stack}>
                        {CREATE_GAME_TYPES.map(type =>
                            pill(
                                type,
                                createGameTypeLabel(type),
                                v.type === type,
                                () => {
                                    set.type(type);
                                    advance({ type });
                                },
                                type === "cash" ? "Sit down and leave any time" : type === "sit-and-go" ? "Starts when the table fills" : "Starts at a set time",
                                `create-type-${type}`
                            )
                        )}
                    </div>
                );
            case "game":
                return (
                    <div className={styles.row}>
                        {[GameVariant.TEXAS_HOLDEM, GameVariant.OMAHA].map(variant =>
                            pill(variant, variant === GameVariant.OMAHA ? "Omaha" : "Texas Hold'em", v.variant === variant, () => {
                                set.variant(variant);
                                advance();
                            })
                        )}
                    </div>
                );
            case "limit":
                return (
                    <div className={styles.row}>
                        {props.limits.map(limit =>
                            pill(limit, bettingLimitLabel(limit), v.limit === limit, () => {
                                set.limit(limit);
                                advance();
                            })
                        )}
                    </div>
                );
            case "stakes":
                return (
                    <>
                        <div className={styles.grid}>
                            {[...stakes.shown, ...(moreStakes ? stakes.more : [])].map(({ level, index }) =>
                                pill(index, formatStakes(level.smallBlind, level.bigBlind), v.stakesIndex === index, () => {
                                    set.stakesIndex(index);
                                    advance();
                                })
                            )}
                        </div>
                        {hasElements(stakes.more) ? (
                            <button type="button" className={styles.more} onClick={() => setMoreStakes(open => !open)} aria-expanded={moreStakes}>
                                {moreStakes ? "Fewer stakes" : "Higher stakes"} <span className={moreStakes ? styles.flip : undefined}>▾</span>
                            </button>
                        ) : null}
                    </>
                );
            case "maxPlayers":
                return (
                    <div className={styles.bubbles}>
                        {SEAT_OPTIONS.map(n =>
                            bubble(n, v.maxPlayers === n, () => {
                                set.maxPlayers(n);
                                set.minPlayers(Math.min(v.minPlayers, n));
                                advance();
                            }, seatNickname(n))
                        )}
                    </div>
                );
            case "minPlayers":
                return (
                    <div className={styles.bubbles}>
                        {minPlayerOptions(v.maxPlayers).map(n =>
                            bubble(n, v.minPlayers === n, () => {
                                set.minPlayers(n);
                                advance();
                            })
                        )}
                    </div>
                );
            case "buyIn":
                return (
                    <div className={styles.stack}>
                        {CASH_BUY_IN_PRESETS.map(p => {
                            const bb = BLIND_LEVELS[v.stakesIndex]?.bigBlind ?? 0;
                            return pill(p.id, p.label, v.minBuyInBB === p.minBB && v.maxBuyInBB === p.maxBB, () => {
                                set.buyIn(p.minBB, p.maxBB);
                                advance();
                            }, `${formatDollars(p.minBB * bb)} – ${formatDollars(p.maxBB * bb)} · ${p.minBB}–${p.maxBB} BB`);
                        })}
                    </div>
                );
            case "seats":
                return (
                    <div className={styles.bubbles}>
                        {SEAT_OPTIONS.map(n =>
                            bubble(n, v.seats === n, () => {
                                set.seats(n);
                                set.tournamentMinPlayers(Math.min(v.tournamentMinPlayers, n));
                                advance();
                            }, seatNickname(n))
                        )}
                    </div>
                );
            case "start":
                return (
                    <>
                        <input type="datetime-local" className={styles.input} value={v.startLocal} onChange={e => set.startLocal(e.target.value)} aria-label="Start time" />
                        <p className={styles.caption}>Needs at least</p>
                        <div className={styles.bubbles}>{minPlayerOptions(v.seats).map(n => bubble(n, v.tournamentMinPlayers === n, () => set.tournamentMinPlayers(n)))}</div>
                        <p className={styles.caption}>Late registration</p>
                        <div className={styles.row}>
                            {LATE_REGISTRATION_LEVEL_OPTIONS.map(n => pill(n, n === 0 ? "Off" : `${n} level${n === 1 ? "" : "s"}`, v.lateRegLevels === n, () => set.lateRegLevels(n)))}
                        </div>
                        {continueButton(startOk)}
                    </>
                );
            case "entry":
                return (
                    <div className={styles.grid}>
                        {ENTRY_OPTIONS.map(d =>
                            pill(d, formatDollars(d), v.entry === d, () => {
                                set.entry(d);
                                advance();
                            })
                        )}
                    </div>
                );
            case "stack":
                return (
                    <div className={styles.row}>
                        {STACK_OPTIONS.map(s =>
                            pill(s.chips, s.chips.toLocaleString("en-US"), v.stack === s.chips, () => {
                                set.stack(s.chips);
                                advance();
                            }, s.label)
                        )}
                    </div>
                );
            case "structure":
                return (
                    <div className={styles.stack}>
                        {BLIND_STRUCTURE_CHOICES.map(c => {
                            const { name, detail } = splitChoiceLabel(c.label);
                            return pill(c.value, name, v.structure === c.value, () => {
                                set.structure(c.value);
                                advance({ structureUsesFormBlinds: choiceUsesFormBlinds(c.value), structureIsCustom: c.value === "custom" });
                            }, detail);
                        })}
                    </div>
                );
            case "openingBlinds":
                return (
                    <div className={styles.row}>
                        {SNG_BLINDS.map((b, i) =>
                            pill(b.bigBlind, `${b.smallBlind} / ${b.bigBlind}`, v.openingBlindsIndex === i, () => {
                                set.openingBlindsIndex(i);
                                advance();
                            })
                        )}
                    </div>
                );
            case "levelTime":
                return (
                    <div className={styles.row}>
                        {LEVEL_TIME_OPTIONS.map(o =>
                            pill(o.minutes, `${o.minutes} min`, v.levelMinutes === o.minutes, () => {
                                set.levelMinutes(o.minutes);
                                advance();
                            }, o.label)
                        )}
                    </div>
                );
            case "customStructure":
                return (
                    <div className={styles.legacy}>
                        <CustomBlindStructureInput value={props.customStructureText} onChange={set.customStructureText} error={props.structureError} labelClassName={styles.srOnly} />
                        <BlindPreviewTable rows={props.blindPreviewRows} />
                        {continueButton(!hasContent(props.structureError))}
                    </div>
                );
            case "antes":
                return (
                    <div className={styles.legacy}>
                        <div className={styles.row}>
                            {pill("off", "No antes", !v.ante.enabled, () => {
                                set.ante({ ...v.ante, enabled: false });
                                advance();
                            }, undefined, "ante-off")}
                            {pill("on", "Antes", v.ante.enabled, () => set.ante({ ...v.ante, enabled: true }), undefined, "ante-on")}
                        </div>
                        {v.ante.enabled ? (
                            <>
                                <p className={styles.caption}>From level</p>
                                <div className={styles.bubbles}>{ANTE_START_LEVELS.map(n => bubble(n, v.ante.startLevel === n, () => set.ante({ ...v.ante, startLevel: n })))}</div>
                                <p className={styles.caption}>Ante size</p>
                                <div className={styles.row}>
                                    {ANTE_PERCENT_QUICK_CHOICES.map(pct => pill(pct, `${pct}%`, v.ante.percentOfBigBlind === pct, () => set.ante({ ...v.ante, percentOfBigBlind: pct }), "of the big blind", `ante-percent-${pct}`))}
                                </div>
                                <p className={styles.caption}>{props.customAntes ? "Your structure sets its own antes; these replace them." : describeAnteForm(v.ante)}</p>
                                {continueButton(!props.anteControlsDisabled)}
                            </>
                        ) : null}
                        <BlindPreviewTable rows={props.blindPreviewRows} />
                    </div>
                );
            case "name":
                return (
                    <>
                        <input
                            ref={nameInput}
                            className={styles.input}
                            value={props.rawName}
                            onChange={e => set.rawName(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === "Enter" && nameOk) advance();
                            }}
                            placeholder="friday-degens"
                            aria-label="Table name"
                            data-testid="create-name"
                        />
                        <p className={`${styles.caption} ${hasValue(props.nameError) || props.insufficientForName ? styles.bad : ""}`}>
                            {hasValue(props.nameError)
                                ? props.nameError
                                : props.insufficientForName
                                  ? `${formatDollars(props.nameFeeUsd)} is more than your wallet has.`
                                  : hasContent(v.name)
                                    ? `${v.name} · ${formatDollars(props.nameFeeUsd)} (10c a letter)`
                                    : "a–z, 0–9 and hyphens · 10c a letter"}
                        </p>
                        {hasContent(v.name)
                            ? continueButton(nameOk, `Use ${v.name}`)
                            : pill("skip", "Skip, no name", false, () => advance(), "Free", "create-skip-name")}
                    </>
                );
            case "summary":
                return (
                    <div className={styles.summary} data-testid="create-summary">
                        <h4>{summaryTitle(v)}</h4>
                        <dl>
                            {summaryRows(v, props.buyInRange).map(r => (
                                <div key={r.label}>
                                    <dt>{r.label}</dt>
                                    <dd>{r.value}</dd>
                                </div>
                            ))}
                            <div className={styles.fee}>
                                <dt>Table fee</dt>
                                <dd>{props.feeText}</dd>
                            </div>
                        </dl>
                        {hasValue(props.shortfall) ? <p className={styles.bad}>{props.shortfall}</p> : null}
                        {props.errors.map(e => (
                            <p key={e} className={styles.bad}>
                                {e}
                            </p>
                        ))}
                        <button type="button" className={styles.create} disabled={props.createDisabled} onClick={props.onCreate} data-testid="create-game">
                            {props.creating ? "Creating…" : "Create game"}
                        </button>
                        <button type="button" className={styles.cancel} onClick={props.onClose}>
                            Cancel
                        </button>
                    </div>
                );
        }
    })();

    return createPortal(
        <div className={styles.overlay} onMouseDown={e => e.target === e.currentTarget && props.onClose()}>
            <div className={styles.card} role="dialog" aria-modal="true" aria-label="Create table" data-testid="create-table-card">
                <div className={styles.head}>
                    <button type="button" className={styles.iconButton} onClick={() => back && goTo(back)} disabled={!back} aria-label="Back" title="Back" data-testid="create-back">
                        <BackIcon />
                    </button>
                    <span className={styles.kicker}>Create table</span>
                    <button type="button" className={styles.iconButton} onClick={props.onClose} aria-label="Close" title="Close">
                        ×
                    </button>
                </div>
                <div className={styles.progress}>
                    <i style={{ width: `${Math.max(4, stepProgress(steps, step) * 100)}%` }} />
                </div>
                {hasElements(answered) ? (
                    <div className={styles.answers}>
                        {answered.map(s => (
                            <button key={s} type="button" onClick={() => goTo(s)} title="Change">
                                {stepAnswer(s, v)}
                            </button>
                        ))}
                    </div>
                ) : null}
                <div key={step} data-step={step} className={`${styles.step} ${direction === "back" ? styles.fromLeft : ""}`}>
                    <h3 className={styles.question}>{STEP_QUESTION[step]}</h3>
                    {body}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default CreateTableCard;
