import NotificationList from "../components/notifications/NotificationList";

function Notifications() {
    return (
        <section className="px-5 py-12 sm:px-8 md:py-16">
            <div className="mx-auto max-w-3xl">
                <h1 className="text-4xl font-bold">Notifications</h1>
                <p className="mt-2 text-zinc-400">
                    Friend requests, vibes, comments and your friends' new Echoes.
                </p>

                <div className="mt-8 rounded-3xl border border-white/10 bg-white/2 p-2">
                    <NotificationList />
                </div>
            </div>
        </section>
    );
}

export default Notifications;
