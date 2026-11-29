import { Fraunces } from "next/font/google";
import type { Metadata } from "next";

const display = Fraunces({
	subsets: ["latin", "latin-ext"],
	variable: "--font-display",
});

export const metadata: Metadata = {
	title: "Sunai — Recepționera vocală AI",
	description:
		"Vorbiți acum cu Sunai — recepționera virtuală AI a Spitalului Privat Sfânta Maria din București. Răspunde 24/7 în română și engleză, oferă asistență telefonică, pe email și prin SMS și confirmă acuratețea informațiilor primite în timpul conversațiilor. Datele sunt criptate și prelucrate conform GDPR.",
};

export default function DemoLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return <div className={`${display.variable} h-full`}>{children}</div>;
}
