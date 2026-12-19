import SectionTitle from "../common/SectionTitle";
import FeatureCard from "./FeatureCard";
import {
    FiMusic,
    FiCamera,
    FiHeart
} from "react-icons/fi";

const features = [
  {
    icon: FiMusic,
    title: "Music remembers",
    description:
      "Every song carries a story. Connect your favorite tracks with the moments they represent."
  },

  {
    icon: FiCamera,
    title: "Capture the real",
    description:
      "Share authentic moments instead of creating a perfect online version of yourself."
  },

  {
    icon: FiHeart,
    title: "Feel connected",
    description:
      "Discover the emotions and memories behind the music your friends share."
  }
];


function WhyEcho() {
    return (
        <section
            id="why-echo"
            className="
                px-5
                py-14
                md:px-8
                md:py-24
            "
        >

            <SectionTitle
                title="Why Echo?"
                description="A different way to remember and share the moments that matter."
            />

            <div className="
                mx-auto
                mt-8
                grid
                max-w-6xl
                gap-4
                md:mt-12
                md:gap-8
                md:grid-cols-3
            ">
                {features.map((feature) => (
                    <FeatureCard key={feature.title} {...feature} />
                ))}
            </div>

        </section>
    );
}

export default WhyEcho;