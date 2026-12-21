import NotificationList from "../components/notifications/NotificationList";

function Notifications() {
    return (
        <section className="px-3 pt-5 pb-10 sm:px-8 sm:py-12 md:py-16">
            <div className="mx-auto max-w-3xl">
                <h1 className="px-1 text-2xl font-bold sm:px-0 sm:text-4xl">Notifications</h1>
                <p className="mt-2 hidden text-zinc-400 sm:block">
                    Friend requests, vibes, comments and your friends' new Echoes.
                </p>

                {/* A framed box from sm up; on phones the list uses the full width. */}
                <div className="mt-3 [--surface:#0B0B10] sm:mt-8 sm:rounded-3xl sm:border sm:border-white/10 sm:bg-white/2 sm:p-2 sm:[--surface:#0F0F14]">
                    <NotificationList />
                </div>
            </div>
        </section>
    );
}

export default Notifications;
