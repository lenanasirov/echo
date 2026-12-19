function SectionTitle ({ title, description}) {
    return (
        <div className="mx-auto max-w-2xl text-center">

            <h2 className="
                text-3xl
                font-bold
                sm:text-4xl
                tracking-tight
            ">
                {title}
            </h2>


            <p className="
                mt-3
                text-zinc-400
                text-base
                sm:mt-4
                sm:text-lg
            ">
                {description}
            </p>

        </div>
    );
}

export default SectionTitle;