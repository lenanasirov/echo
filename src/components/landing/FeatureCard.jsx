import { motion } from "framer-motion";

function FeatureCard ({ icon, title, description }) {
    const Icon = icon;

    return (
        <div
            className="
                flex
                gap-4
                rounded-3xl
                border
                border-white/10
                bg-[#15151D]
                p-5
                md:block
                md:p-8
                transition-all
                duration-300
                hover:-translate-y-2
                hover:border-purple-500/30
            "
        >

            <motion.div 
                whileHover={{
                    scale: 1.1
                }}

                className="
                    flex
                    h-12
                    w-12
                    shrink-0
                    items-center
                    justify-center
                    rounded-2xl
                    bg-linear-to-br
                    from-purple-500
                    to-pink-500
                    text-2xl
                    md:h-14
                    md:w-14
                    md:text-3xl
                    shadow-lg
                    shadow-purple-500/20
                "
            >
                <Icon />
            </motion.div>

            {/* Beside the icon on phones, under it from md up. */}
            <div className="min-w-0">
                <h3 
                    className="
                        text-lg
                        font-semibold
                        md:mt-5
                        md:text-xl
                    "
                >
                    {title}
                </h3>

                <p 
                    className="
                        mt-1
                        text-zinc-400
                        leading-relaxed
                        md:mt-2
                    "
                >
                    {description}
                </p>
            </div>


        </div>
    );
}

export default FeatureCard;