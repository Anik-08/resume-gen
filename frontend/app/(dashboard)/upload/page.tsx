import UploadClient from "./UploadClient";

export default function UploadPage() {
	return (
		<main className="space-y-8 p-6">
			{/* Banner */}
			<div className="rounded-xl bg-white px-6 py-5 shadow-sm">
				<h1 className="text-2xl md:text-3xl font-bold text-black">
					Upload Your Resume
				</h1>
				<p className="mt-1 text-sm text-slate-700">
					Let&apos;s get started. Upload existing resume and we&apos;ll analyze it.
				</p>
			</div>

			{/* Content */}
			<UploadClient />
		</main>
	);
}

