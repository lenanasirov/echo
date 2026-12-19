import SectionTitle from "../common/SectionTitle";
import PhoneMockup from "./PhoneMockup";

function AppPreview() {
    return (
        <section 
            className="
                relative
                overflow-x-clip
                px-5
                py-14
                md:px-8
                md:py-28
            "
        >
            <div
                className="
                    absolute
                    left-1/2
                    top-1/2
                    h-96
                    w-96
                    -translate-x-1/2
                    -translate-y-1/2
                    rounded-full
                    bg-purple-600/20
                    blur-3xl
                "
            />

            <SectionTitle
                title="See Echo in action"
                description="A glimpse into how your memories come to life."
            />

            {/* Phones: one screen at a time, swiped sideways, with the next
                one peeking in. From md up, all three side by side. */}
            <div
                className="
                    relative
                    -mx-5
                    mt-8
                    flex
                    snap-x
                    snap-mandatory
                    gap-6
                    overflow-x-auto
                    px-[max(1.25rem,calc(50%-9rem))]
                    -mb-10
                    pb-16
                    pt-4
                    [scrollbar-width:none]
                    md:mx-auto
                    md:mt-16
                    md:max-w-7xl
                    md:snap-none
                    md:flex-wrap
                    md:justify-center
                    md:gap-10
                    md:overflow-visible
                    md:mb-0
                    md:px-0
                "
            >

                <PhoneMockup type="feed" title="Your friends' moments" delay={0} />

                <PhoneMockup type="profile" title="Your soundtrack" delay={0.7} />

                <PhoneMockup type="notifications" title="Vibes from friends" delay={1.4} />

            </div>

            <p className="mt-2 text-center text-sm text-zinc-500 md:hidden">
                Swipe to see more
            </p>

        </section>
    );
}

export default AppPreview;