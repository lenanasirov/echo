import { useId, useRef, useState } from "react";

import { MOOD_COLORS, MOOD_GROUPS, MOODS } from "../../utils/moods";

/**
 * The mood as word tabs: Heart, Mind, Body and Style, each showing its
 * moods as emoji with their names. It opens on the chosen mood's tab.
 * The tabs move with the left and right arrow keys (Home and End too),
 * and the moods are a radio group, so the arrow keys move between them.
 * `value` and `onChange` use the mood's ID. `legend` names the group
 * ("Mood"); `legendClassName` styles it, for example to hide it when a
 * heading already says it.
 */
function MoodSelect({ value, onChange, legend = "Mood", legendClassName = "text-sm text-zinc-400" }) {
    const id = useId();
    const tabRefs = useRef([]);

    const selectedGroup = MOODS.find((mood) => mood.id === value)?.group;
    const [groupId, setGroupId] = useState(selectedGroup ?? MOOD_GROUPS[0].id);

    const tabId = (group) => `${id}-tab-${group}`;
    const panelId = `${id}-panel`;

    const handleTabKeyDown = (event, index) => {
        const last = MOOD_GROUPS.length - 1;
        const moves = {
            ArrowRight: index === last ? 0 : index + 1,
            ArrowLeft: index === 0 ? last : index - 1,
            Home: 0,
            End: last
        };

        if (event.key in moves) {
            event.preventDefault();
            setGroupId(MOOD_GROUPS[moves[event.key]].id);
            tabRefs.current[moves[event.key]]?.focus();
        }
    };

    return (
        <fieldset>
            <legend className={legendClassName}>{legend}</legend>

            <div role="tablist" aria-label="Mood types" className="mt-2 flex gap-7 border-b border-white/10">
                {MOOD_GROUPS.map((group, index) => {
                    const isActive = group.id === groupId;

                    return (
                        <button
                            key={group.id}
                            ref={(element) => { tabRefs.current[index] = element; }}
                            id={tabId(group.id)}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            aria-controls={panelId}
                            tabIndex={isActive ? 0 : -1}
                            onClick={() => setGroupId(group.id)}
                            onKeyDown={(event) => handleTabKeyDown(event, index)}
                            className={`-mb-px border-b-2 py-2.5 text-[15px] focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-purple-400 ${isActive ? "border-white font-semibold text-white" : "border-transparent text-zinc-500 hover:text-zinc-300"}`}
                        >
                            {group.label}
                        </button>
                    );
                })}
            </div>

            <div
                id={panelId}
                role="tabpanel"
                aria-labelledby={tabId(groupId)}
                className="mt-3 grid grid-cols-3 gap-y-1 short:grid-cols-5 short:gap-y-0"
            >
                {MOODS.filter((mood) => mood.group === groupId).map((mood) => {
                    const isChosen = mood.id === value;
                    const color = MOOD_COLORS[mood.id];

                    return (
                        <label key={mood.id} className="group flex cursor-pointer flex-col items-center gap-1.5 py-2">
                            <input
                                type="radio"
                                name={`${id}-mood`}
                                value={mood.id}
                                checked={isChosen}
                                onChange={() => onChange(mood.id)}
                                className="peer sr-only"
                            />
                            <span
                                aria-hidden="true"
                                style={isChosen ? { boxShadow: `0 0 0 2px ${color}`, backgroundColor: `${color}29` } : undefined}
                                className="flex h-13 w-13 items-center justify-center rounded-full text-3xl leading-none group-hover:bg-white/5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-purple-400"
                            >
                                {mood.emoji}
                            </span>
                            <span
                                style={isChosen ? { color } : undefined}
                                className={`text-sm ${isChosen ? "font-semibold" : "text-zinc-400 group-hover:text-zinc-200"}`}
                            >
                                {mood.label}
                            </span>
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}

export default MoodSelect;
