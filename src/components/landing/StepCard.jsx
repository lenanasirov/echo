import { motion } from "framer-motion";

function StepCard ({ number, icon, title, description }) {
    const Icon = icon;

    return (
        <motion.div
            initial={{
                opacity: 0,
                y: 40
            }}

            whileInView={{
                opacity: 1,
                y: 0
            }}

            viewport={{
                once: true
            }}

            transition={{
                duration: 0.6
            }}

            className="
                flex
                items-start
                gap-4
                text-left
                md:flex-col
                md:items-center
                md:gap-0
                md:text-center
            "
        >

        <motion.div
            whileHover={{
            scale: 1.1
            }}

            className="
                flex
                h-14
                w-14
                shrink-0
                items-center
                justify-center
                rounded-full
                bg-linear-to-br
                from-purple-500
                to-pink-500
                text-2xl
                md:h-20
                md:w-20
                md:text-4xl
                shadow-xl
                shadow-purple-500/30
            "
        >
                <Icon />
            </motion.div>

            {/* Beside the icon on phones, under it from md up. */}
            <div className="min-w-0 md:flex md:flex-col md:items-center">
                <span
                    className="
                    text-xs
                    text-zinc-500
                    md:mt-6
                    md:text-sm
                    "
                >
                    STEP {number}
                </span>

                <h3
                    className="
                    mt-0.5
                    text-lg
                    font-semibold
                    md:mt-2
                    md:text-xl
                    "
                >
                    {title}
                </h3>

                <p
                    className="
                    mt-1
                    max-w-xs
                    text-zinc-400
                    md:mt-3
                    "
                >
                    {description}
                </p>
            </div>


        </motion.div>
    );
}

export default StepCard;