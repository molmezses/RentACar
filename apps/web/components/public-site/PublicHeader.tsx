//Üst menüyü yönetir
import Link from "next/link";
//Header bileşeni dışardan hangi bilgileri alcak
type PublicHeaderProps = {
    companyName: string;
    bookingHref: string;
    trackingHref: string;
};

export default function PublicHeader({
    companyName,
    bookingHref,
    trackingHref,
}: PublicHeaderProps) {
    return (
        <header className="border-b border-slate-200 bg-white">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-10">

                <Link
                    href={bookingHref}
                    prefetch={false}
                    className="break-words text-xl font-bold text-[#172e26]"
                >
                    {companyName}
                </Link>

                <nav
                    aria-label="Ana navigasyon"
                    className="flex flex-wrap items-center gap-2"
                >
                    <Link
                        href={bookingHref}
                        prefetch={false}
                        className="rounded-lg px-3 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                        Rezervasyon
                    </Link>

                    <Link
                        href={trackingHref}
                        prefetch={false}
                        className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                    >
                        Rezervasyon Takibi
                    </Link>
                </nav>

            </div>
        </header>
    );
}