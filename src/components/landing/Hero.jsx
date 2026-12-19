import Button from "../common/Button";
import MomentCard from "../moment/MomentCard";

import { motion } from "framer-motion";
import { FiArrowRight } from "react-icons/fi";
import { Link } from "react-router-dom";

function Hero() {
  return (
    <section className="
      relative
      flex
      items-center
      overflow-hidden
      px-5
      pt-6
      pb-16
      md:min-h-[80vh]
      md:px-8
      md:py-0
    ">
        
        <div className="
            absolute
            left-20
            top-20
            h-72
            w-72
            rounded-full
            bg-purple-600/20
            blur-3xl
        "/>

        <div className="
            absolute
            bottom-10
            right-20
            h-80
            w-80
            rounded-full
            bg-pink-500/20
            blur-3xl
        "/>

      <div className="
        relative
        z-10
        mx-auto
        grid
        max-w-7xl
        grid-cols-1
        gap-12
        md:grid-cols-2
        items-center
      ">

        {/* Text Side */}
        <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
                duration: 0.8
            }}
        >

          <h1 className="
            text-[2.6rem]
            leading-[1.05]
            sm:text-5xl
            sm:leading-tight
            md:text-7xl
            font-extrabold
            tracking-tight
          ">
            Every moment
            <br />
            <span className="
                bg-linear-to-r
                from-purple-400
                to-pink-400
                bg-clip-text
                text-transparent
            ">
                has a soundtrack.
            </span>

          </h1>


          <p className="
            mt-5
            max-w-lg
            text-base
            text-zinc-400
            sm:mt-6
            sm:text-lg
          ">
            Turn everyday moments into lasting memories through music, emotion, and photography.
          </p>


          <div     
            className="
              mt-7
              flex
              flex-row
              items-center
              gap-6
              sm:mt-8
            "
          >
            <Link to="/register">
              <Button>
                Start Echoing
              </Button>
            </Link>

            <a
              href="#why-echo"
              className="
                flex
                items-center
                gap-2
                font-medium
                text-zinc-400
                transition-colors
                duration-300
                hover:text-white
              "
            >
              Learn More 
              <FiArrowRight />
            </a>
          </div>

        </motion.div>


        {/* Preview Side */}
        <motion.div className="
            flex
            justify-center
            "
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
                delay: 0.2,
                duration: 0.8
            }}
        >

          <MomentCard />

        </motion.div>


      </div>

    </section>
  );
}

export default Hero;