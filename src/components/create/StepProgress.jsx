/**
 * Where you are in making an Echo: one bar per step, the done ones lit.
 * Screen readers hear "Step 2 of 4".
 */
function StepProgress({ step, total }) {
    return (
        <div className="flex w-32 gap-1.5" role="img" aria-label={`Step ${step} of ${total}`}>
            {Array.from({ length: total }, (_, index) => (
                <span
                    key={index}
                    className={`h-[3px] flex-1 rounded-full transition-colors ${index < step ? "bg-white" : "bg-white/20"}`}
                />
            ))}
        </div>
    );
}

export default StepProgress;
