import { useRef } from "react";

/**
 * Tabs under the profile card. tabs: [{ id, label, count }]. The panels
 * are rendered by the page, with id `profile-panel-<id>`.
 */
function ProfileTabs({ tabs, activeTab, onChange }) {
    const buttons = useRef({});

    // Left and right arrows move between tabs, as in other tab lists.
    const handleKeyDown = (event, index) => {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;

        if (step === 0) {
            return;
        }

        event.preventDefault();
        const next = tabs[(index + step + tabs.length) % tabs.length];
        onChange(next.id);
        buttons.current[next.id]?.focus();
    };

    return (
        <div className="flex gap-6 border-b border-white/10" role="tablist" aria-label="Profile">
            {tabs.map((tab, index) => {
                const isActive = tab.id === activeTab;

                return (
                    <button
                        key={tab.id}
                        ref={(element) => {
                            buttons.current[tab.id] = element;
                        }}
                        type="button"
                        role="tab"
                        id={`profile-tab-${tab.id}`}
                        aria-selected={isActive}
                        aria-controls={`profile-panel-${tab.id}`}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => onChange(tab.id)}
                        onKeyDown={(event) => handleKeyDown(event, index)}
                        className={`-mb-px flex items-center gap-2 border-b-2 pb-3 text-lg font-semibold transition ${
                            isActive
                                ? "border-purple-500 text-white"
                                : "border-transparent text-zinc-500 hover:text-zinc-300"
                        }`}
                    >
                        {tab.label}
                        {tab.count !== undefined && tab.count !== null && (
                            <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs font-medium text-zinc-400">
                                {tab.count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}

export default ProfileTabs;
