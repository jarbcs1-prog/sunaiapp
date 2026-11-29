import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "Audio pipeline A/B test",
};

export default function AudioTestLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return <div className="h-full">{children}</div>;
}
