//Alt bölümü yönetir
type PublicFooterProps = {
    companyName: string;
};

export default function PublicFooter({
    companyName,
}: PublicFooterProps) {
    return (
        <footer className="border-t border-slate-200 bg-white">
            <div className="mx-auto max-w-7xl px-4 py-6 text-center sm:px-6 lg:px-10">
                <p className="break-words text-sm font-medium text-slate-600">
                    {companyName}
                </p>
            </div>
        </footer>
    );
}