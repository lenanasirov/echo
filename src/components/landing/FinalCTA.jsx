import { motion } from "framer-motion";
import Button from "../common/Button";
import { Link } from "react-router-dom";

function FinalCTA() {
    return(
        <section 
            className="
                relative
                overflow-x-clip
                px-5
                py-20
                md:px-8
                md:py-32
            "
        >

            {/* Background glow */}
            <div
                className="
                    absolute
                    left-1/2
                    top-1/2
                    h-72
                    w-72
                    md:h-125
                    md:w-125
                    -translate-x-1/2
                    -translate-y-1/2
                    rounded-full
                    bg-purple-600/20
                    blur-3xl
                "
            />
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
                        duration: 0.8
                    }}

                    className="
                        relative
                        mx-auto
                        max-w-3xl
                        text-center
                    "
                >
                    <h2
                        className="
                            text-4xl
                            font-extrabold
                            tracking-tight
                            sm:text-5xl
                            md:text-6xl
                        "
                    >
                        Don't let your moments
                        <br/>

                        <span
                            className="
                                bg-linear-to-r
                                from-purple-400
                                to-pink-400
                                bg-clip-text
                                text-transparent
                            "
                        >
                            be forgotten.
                        </span>
                        
                    </h2>

                    <p
                        className="
                            mx-auto
                            mt-6
                            max-w-xl
                            md:mt-8
                            text-lg
                            leading-relaxed
                            text-zinc-400
                        "
                    >
                        Keep the songs.
                        <br />
                        Keep the feelings.
                        <br />
                        Keep the memories.
                    </p>

                    <motion.div
                        className="
                            mt-8
                            flex
                            justify-center
                            md:mt-10
                        "

                        whileHover={{
                            scale: 1.05
                        }}
                    >
                        <Link to="/register">
                            <Button>
                                Join Echo
                            </Button>
                        </Link>


                    </motion.div>

                </motion.div>

        </section>

    );
}

export default FinalCTA;