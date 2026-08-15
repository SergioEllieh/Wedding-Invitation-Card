"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Cropper, { type Area } from "react-easy-crop";
import { Copy, Download, GripVertical, ImageIcon, MessageCircle, Music2, Pencil, Plus, RotateCcw, RotateCw, Save, Settings2, Trash2, Users, ZoomIn, ZoomOut } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";

import { createClient } from "@/lib/supabase/client";
import { cropImageToWebp } from "@/lib/cropImage";
import { storagePublicUrl } from "@/lib/supabase/storage";
import { websiteImageSlotByKey, websiteImageSlots, type WebsiteImageSlotKey } from "@/lib/imageSlots";
import type { WeddingEvent } from "@/lib/types";
import type { WeddingContent } from "@/lib/weddingContent";
import OurStory, { type StoryElement, type StoryElementSelection } from "@/components/sections/OurStory";

type RsvpStatus = "yes" | "no" | "pending";
type Filter = "all" | RsvpStatus;

type GroupMember = {
	id: string;
	full_name: string;
	rsvp_status: RsvpStatus;
	attending_count: number;
};

type GuestEntry = {
	id: string;
	member_id: string | null;
	wedding_id: string;
	invite_slug: string;
	guest_name: string | null;
	family_name: string | null;
	display_name: string;
	max_guests: number;
	invited_by: "bride" | "groom";
	rsvp: { status: "yes" | "no"; attending_count: number } | null;
	group: {
		id: string;
		label: string;
		rsvp_mode: "group" | "individual";
		members: GroupMember[];
	} | null;
};

type Overview = {
	totalInvited: number;
	confirmed: number;
	declined: number;
	pending: number;
	expectedAttendees: number;
};

type RsvpMessage = {
	id: string;
	display_name: string;
	status: "yes" | "no";
	message: string;
};

type MusicInfo = {
	path: string;
	filename: string;
	isLegacy: boolean;
};

type ManagedImage = {
	key: string;
	storage_path: string;
	storage_bucket: string;
	original_filename: string;
	updated_at: string;
	url: string;
};

type EditableImageSlot = Omit<Pick<(typeof websiteImageSlots)[number], "key" | "label" | "fallbackSrc" | "cropAspect" | "outputWidth">, "key"> & { key: string };
type DynamicStoryImage = {
	storyId: string;
	label: string;
	url: string;
};

type StoryImageEntry =
	| { kind: "built-in"; storyId: string; slot: (typeof websiteImageSlots)[number] }
	| { kind: "dynamic"; story: DynamicStoryImage };

type StoryImageSources = {
	hello: string;
	firstDate: string;
	proposal: string;
	engagement: string;
};

function storyImageSources(images: ManagedImage[]): StoryImageSources {
	const imageUrls = new Map(images.map((image) => [image.key, image.url]));
	return {
		hello: imageUrls.get("story_hello") ?? websiteImageSlotByKey.story_hello.fallbackSrc!,
		firstDate: imageUrls.get("story_first_date") ?? websiteImageSlotByKey.story_first_date.fallbackSrc!,
		proposal: imageUrls.get("story_proposal") ?? websiteImageSlotByKey.story_proposal.fallbackSrc!,
		engagement: imageUrls.get("story_engagement") ?? websiteImageSlotByKey.story_engagement.fallbackSrc!,
	};
}

const storyImageSlotByImageKey = {
	hello: websiteImageSlotByKey.story_hello,
	firstDate: websiteImageSlotByKey.story_first_date,
	proposal: websiteImageSlotByKey.story_proposal,
	engagement: websiteImageSlotByKey.story_engagement,
} as const;

function storyImageEntries(story: WeddingContent["story"] | null): StoryImageEntry[] {
	const entries: StoryImageEntry[] = [];
	for (const [index, item] of (story?.items ?? []).entries()) {
		const storyId = item.id;
		if (!storyId) continue;
		const label = item.title.trim() || `Story ${index + 1}`;
		if (item.imagePath) {
			entries.push({ kind: "dynamic", story: { storyId, label, url: storagePublicUrl(item.imageBucket ?? "wedding-images", item.imagePath) } });
			continue;
		}
		const slot = item.imageKey ? storyImageSlotByImageKey[item.imageKey] : undefined;
		if (slot) entries.push({ kind: "built-in", storyId, slot });
	}
	return entries;
}

const emptyOverview: Overview = {
	totalInvited: 0,
	confirmed: 0,
	declined: 0,
	pending: 0,
	expectedAttendees: 0,
};

function statusFor(entry: GuestEntry): RsvpStatus {
	return entry.rsvp?.status ?? "pending";
}

function statusLabel(status: RsvpStatus): string {
	if (status === "yes") return "Coming";
	if (status === "no") return "Not coming";
	return "No response";
}

function attendanceLabel(status: RsvpStatus): string {
	if (status === "yes") return "Yes";
	if (status === "no") return "No";
	return "--";
}

export function AdminDashboard() {
	const router = useRouter();
	const [isSigningOut, setIsSigningOut] = useState(false);
	const [entries, setEntries] = useState<GuestEntry[]>([]);
	const [messages, setMessages] = useState<RsvpMessage[]>([]);
	const [overview, setOverview] = useState<Overview>(emptyOverview);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [query, setQuery] = useState("");
	const [filter, setFilter] = useState<Filter>("all");
	const [isAdding, setIsAdding] = useState(false);
	const [addKind, setAddKind] = useState<"guest" | "group">("guest");
	const [editing, setEditing] = useState<GuestEntry | null>(null);
	const [isEditingMusic, setIsEditingMusic] = useState(false);
	const [isEditingImages, setIsEditingImages] = useState(false);
	const [isEditingWeddingDetails, setIsEditingWeddingDetails] = useState(false);

	async function loadDashboard() {
		try {
			const response = await fetch("/api/admin/guests", { cache: "no-store" });
			if (!response.ok) throw new Error("Unable to load the guest list.");
			const data = (await response.json()) as { entries: GuestEntry[]; messages: RsvpMessage[]; overview: Overview };
			setError("");
			setEntries(data.entries);
			setMessages(data.messages);
			setOverview(data.overview);
		} catch (loadError) {
			setError(loadError instanceof Error ? loadError.message : "Unable to load the guest list.");
		} finally {
			setIsLoading(false);
		}
	}

	useEffect(() => {
		const refreshTimer = window.setTimeout(() => {
			void loadDashboard();
		}, 0);
		const refreshInterval = window.setInterval(() => {
			void loadDashboard();
		}, 30_000);

		return () => {
			window.clearTimeout(refreshTimer);
			window.clearInterval(refreshInterval);
		};
	}, []);

	async function handleSignOut() {
		setIsSigningOut(true);

		const supabase = createClient();
		await supabase.auth.signOut();

		router.replace("/admin/login");
		router.refresh();
	}

	function invitationUrl(slug: string) {
		return `${window.location.origin}/invite/${slug}`;
	}

	async function copyInvitationLink(slug: string) {
		await navigator.clipboard.writeText(invitationUrl(slug));
		setNotice("Invitation link copied.");
	}

	function shareInvitationViaWhatsApp(slug: string) {
		const url = invitationUrl(slug);
		const text = `You're invited to our wedding! 💍\n\nWe would love to celebrate our special day with you.\n\nView your invitation here:\n${url}`;
		window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
	}

	async function deleteGuest(entry: GuestEntry) {
		if (!window.confirm(`Delete ${entry.display_name} and its invitation?`)) return;
		setError("");
		const response = await fetch(`/api/admin/guests/${entry.id}`, { method: "DELETE" });
		if (!response.ok) {
			setError("Unable to delete this invitation.");
			return;
		}
		setNotice("Invitation deleted.");
		await loadDashboard();
	}

	function exportRsvpList() {
		const rows = [
			["Name", "Group", "Invited by", "RSVP status", "Attending", "Invitation slug"],
			...visibleEntries.map((entry) => [
				entry.display_name,
				entry.group?.label ?? "",
				entry.invited_by,
				statusLabel(statusFor(entry)),
				attendanceLabel(statusFor(entry)),
				entry.invite_slug,
			]),
		];
		const csv = rows
			.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(","))
			.join("\n");
		const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = "wedding-rsvp-list.csv";
		link.click();
		URL.revokeObjectURL(url);
	}

	const normalizedQuery = query.trim().toLowerCase();
	const visibleEntries = entries.filter((entry) => {
		const matchesStatus = filter === "all" || statusFor(entry) === filter;
		const matchesQuery = !normalizedQuery || [entry.display_name, entry.guest_name, entry.family_name]
			.filter(Boolean)
			.some((value) => value!.toLowerCase().includes(normalizedQuery));
		return matchesStatus && matchesQuery;
	});

	const weddingId = entries[0]?.wedding_id;

	return (
		<main className="min-h-screen bg-[#f5f0e8] px-4 py-8 text-[#2f2a27] sm:px-6 sm:py-12">
			<div className="mx-auto max-w-5xl">
				<header className="flex flex-col gap-5 border-b border-[#d9c9a7] pb-6 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<p className="text-sm font-medium uppercase tracking-widest text-[#89733f]">
							Nemer & Thouraya
						</p>
						<h1 className="mt-2 font-display text-3xl text-[#3d342d] sm:text-4xl">
							Wedding Administration
						</h1>
					</div>
					<div className="flex flex-wrap gap-3 sm:justify-end">
					<button
						type="button"
						onClick={() => setIsEditingWeddingDetails(true)}
						className="inline-flex items-center gap-2 self-start rounded-xl border border-[#b89d60] bg-[#fffdf9] px-4 py-2.5 text-sm font-semibold text-[#51442a] transition hover:bg-[#f2e8d5] sm:self-auto"
					>
						<Settings2 size={16} /> Edit Wedding Details
					</button>
					<button
						type="button"
						onClick={() => setIsEditingMusic(true)}
						className="inline-flex items-center gap-2 self-start rounded-xl border border-[#b89d60] bg-[#fffdf9] px-4 py-2.5 text-sm font-semibold text-[#51442a] transition hover:bg-[#f2e8d5] sm:self-auto"
					>
						<Music2 size={16} /> Edit Music
					</button>
					<button
						type="button"
						onClick={() => setIsEditingImages(true)}
						className="inline-flex items-center gap-2 self-start rounded-xl border border-[#b89d60] bg-[#fffdf9] px-4 py-2.5 text-sm font-semibold text-[#51442a] transition hover:bg-[#f2e8d5] sm:self-auto"
					>
						<ImageIcon size={16} /> Edit Images
					</button>
					<button
						type="button"
						onClick={handleSignOut}
						disabled={isSigningOut}
						className="self-start rounded-xl border border-[#b89d60] bg-[#fffdf9] px-4 py-2.5 text-sm font-semibold text-[#51442a] transition hover:bg-[#f2e8d5] disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
					>
						{isSigningOut ? "Signing out..." : "Sign out"}
					</button>
					</div>
				</header>

				<section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
					<OverviewCard label="Total invited" value={overview.totalInvited} />
					<OverviewCard label="Confirmed" value={overview.confirmed} tone="positive" />
					<OverviewCard label="Declined" value={overview.declined} tone="negative" />
					<OverviewCard label="No response" value={overview.pending} tone="pending" />
					<OverviewCard label="Expected attendees" value={overview.expectedAttendees} tone="accent" />
				</section>

				<section className="mt-8 border border-[#d9c9a7] bg-[#fffdf9]/90 p-5 shadow-[0_16px_36px_rgba(79,62,35,0.08)] sm:p-7">
					<div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
						<div>
							<h2 className="font-display text-2xl text-[#3d342d]">Guest list</h2>
							<p className="mt-1 text-sm text-[#62594f]">Live invitation and RSVP tracking.</p>
						</div>
						<div className="flex flex-wrap gap-2">
							<button type="button" onClick={() => { setIsAdding(true); setAddKind("guest"); }} className="inline-flex items-center gap-2 rounded-lg bg-[#d4af37] px-3 py-2 text-sm font-semibold text-[#2e261f] hover:bg-[#c69f2e]"><Plus size={16} /> Add guest</button>
							<button type="button" onClick={() => { setIsAdding(true); setAddKind("group"); }} className="inline-flex items-center gap-2 rounded-lg border border-[#b89d60] px-3 py-2 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]"><Users size={16} /> Add group</button>
							<button type="button" onClick={exportRsvpList} className="inline-flex items-center gap-2 rounded-lg border border-[#b89d60] px-3 py-2 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]"><Download size={16} /> Export RSVP</button>
						</div>
					</div>

					<div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
						<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search guests by name" className="min-w-0 rounded-lg border border-[#d7c39f] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#b89d60]" />
						<select value={filter} onChange={(event) => setFilter(event.target.value as Filter)} className="min-w-0 rounded-lg border border-[#d7c39f] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#b89d60]">
							<option value="all">All RSVP statuses</option><option value="yes">Coming</option><option value="no">Not coming</option><option value="pending">No response</option>
						</select>
					</div>

					{error ? <p className="mt-4 rounded-lg bg-[#fdf1ee] px-3 py-2 text-sm text-[#874336]">{error}</p> : null}
					{notice ? <p className="mt-4 rounded-lg bg-[#eef6ed] px-3 py-2 text-sm text-[#35633a]">{notice}</p> : null}

					<div className="mt-5 hidden overflow-x-auto lg:block">
						<table className="w-full min-w-[700px] text-left text-sm">
							<thead className="border-y border-[#dfd3ba] text-xs uppercase tracking-wide text-[#74675a]"><tr><th className="w-[28%] px-3 py-3 font-semibold">Guest</th><th className="w-[12%] px-3 py-3 font-semibold">Invited by</th><th className="w-[12%] px-3 py-3 font-semibold">RSVP</th><th className="w-[10%] px-3 py-3 font-semibold">Maximum</th><th className="w-[22%] px-3 py-3 font-semibold">Invitation</th><th className="w-[16%] px-3 py-3 font-semibold"><span className="sr-only">Actions</span></th></tr></thead>
							<tbody>
								{isLoading ? <tr><td colSpan={6} className="px-3 py-8 text-center text-[#74675a]">Loading guests...</td></tr> : null}
								{!isLoading && visibleEntries.length === 0 ? <tr><td colSpan={6} className="px-3 py-8 text-center text-[#74675a]">No invitations match this view.</td></tr> : null}
								{visibleEntries.map((entry) => <GuestRow key={entry.member_id ?? entry.id} entry={entry} onCopy={copyInvitationLink} onWhatsApp={shareInvitationViaWhatsApp} onEdit={setEditing} onDelete={deleteGuest} />)}
							</tbody>
						</table>
					</div>
					<div className="mt-5 space-y-3 lg:hidden">
						{isLoading ? <p className="py-8 text-center text-sm text-[#74675a]">Loading guests...</p> : null}
						{!isLoading && visibleEntries.length === 0 ? <p className="py-8 text-center text-sm text-[#74675a]">No invitations match this view.</p> : null}
						{visibleEntries.map((entry) => <GuestCard key={entry.member_id ?? entry.id} entry={entry} onCopy={copyInvitationLink} onWhatsApp={shareInvitationViaWhatsApp} onEdit={setEditing} onDelete={deleteGuest} />)}
					</div>
				</section>

				<section className="mt-8 border border-[#d9c9a7] bg-[#fffdf9]/90 p-5 shadow-[0_16px_36px_rgba(79,62,35,0.08)] sm:p-7">
					<div>
						<h2 className="font-display text-2xl text-[#3d342d]">RSVP messages</h2>
						<p className="mt-1 text-sm text-[#62594f]">Messages submitted with each invitation RSVP.</p>
					</div>

					<div className="mt-5 hidden overflow-x-auto lg:block">
						<table className="w-full min-w-[620px] text-left text-sm">
							<thead className="border-y border-[#dfd3ba] text-xs uppercase tracking-wide text-[#74675a]">
								<tr><th className="px-3 py-3 font-semibold">Guest / Group</th><th className="px-3 py-3 font-semibold">Attending</th><th className="px-3 py-3 font-semibold">Message</th></tr>
							</thead>
							<tbody>
								{isLoading ? <tr><td colSpan={3} className="px-3 py-8 text-center text-[#74675a]">Loading RSVP messages...</td></tr> : null}
								{!isLoading && messages.length === 0 ? <tr><td colSpan={3} className="px-3 py-8 text-center text-[#74675a]">No RSVP messages yet.</td></tr> : null}
								{messages.map((message) => <RsvpMessageRow key={message.id} message={message} />)}
							</tbody>
						</table>
					</div>
					<div className="mt-5 space-y-3 lg:hidden">
						{isLoading ? <p className="py-8 text-center text-sm text-[#74675a]">Loading RSVP messages...</p> : null}
						{!isLoading && messages.length === 0 ? <p className="py-8 text-center text-sm text-[#74675a]">No RSVP messages yet.</p> : null}
						{messages.map((message) => <RsvpMessageCard key={message.id} message={message} />)}
					</div>
				</section>
			</div>

			{isAdding ? <GuestForm kind={addKind} weddingId={weddingId} onClose={() => setIsAdding(false)} onSaved={async () => { setIsAdding(false); setNotice("Invitation saved."); await loadDashboard(); }} onError={setError} /> : null}
			{editing ? <EditGuestForm entry={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); setNotice("Invitation updated."); await loadDashboard(); }} onError={setError} /> : null}
			{isEditingMusic ? <MusicForm onClose={() => setIsEditingMusic(false)} onSaved={(message) => { setIsEditingMusic(false); setNotice(message); }} /> : null}
			{isEditingImages ? <ImageManager onClose={() => setIsEditingImages(false)} onSaved={setNotice} /> : null}
			{isEditingWeddingDetails ? <WeddingDetailsManager onClose={() => setIsEditingWeddingDetails(false)} onSaved={(message) => { setNotice(message); setIsEditingWeddingDetails(false); }} /> : null}
		</main>
	);
}

function OverviewCard({ label, value, tone = "default" }: { label: string; value: number; tone?: "default" | "positive" | "negative" | "pending" | "accent" }) {
	const colors = { default: "border-[#d9c9a7]", positive: "border-[#9fbd95]", negative: "border-[#dcaaa0]", pending: "border-[#d5c582]", accent: "border-[#b89d60]" };
	return <div className={`border bg-[#fffdf9] p-4 ${colors[tone]}`}><p className="text-xs font-medium uppercase tracking-wide text-[#74675a]">{label}</p><p className="mt-2 font-display text-3xl text-[#3d342d]">{value}</p></div>;
}

function GuestRow({ entry, onCopy, onWhatsApp, onEdit, onDelete }: { entry: GuestEntry; onCopy: (slug: string) => void; onWhatsApp: (slug: string) => void; onEdit: (entry: GuestEntry) => void; onDelete: (entry: GuestEntry) => void }) {
	const status = statusFor(entry);
	const statusColors = { yes: "bg-[#e3f1df] text-[#35633a]", no: "bg-[#f9e4df] text-[#874336]", pending: "bg-[#f6efda] text-[#715f24]" };
	return <tr className="border-b border-[#eee6d7]"><td className="px-3 py-4 font-medium text-[#3d342d]"><div>{entry.display_name}</div>{entry.group ? <div className="mt-1 text-xs font-normal text-[#74675a]">Group: {entry.group.label}</div> : null}</td><td className="px-3 py-4 capitalize">{entry.invited_by}</td><td className="px-3 py-4"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[status]}`}>{statusLabel(status)}</span></td><td className="px-3 py-4">{entry.max_guests}</td><td className="px-3 py-4"><span className="block truncate font-mono text-xs">/invite/{entry.invite_slug}</span></td><td className="px-3 py-4"><div className="flex justify-end gap-1"><IconButton label="Copy invitation link" onClick={() => onCopy(entry.invite_slug)}><Copy size={16} /></IconButton><button type="button" aria-label="Share invitation via WhatsApp" title="Share invitation via WhatsApp" onClick={() => onWhatsApp(entry.invite_slug)} className="inline-flex h-8 items-center gap-1 rounded-md border border-[#9fbd95] px-2 text-xs font-semibold text-[#35633a] hover:bg-[#e3f1df]"><MessageCircle size={15} /> WhatsApp</button><IconButton label="Edit invitation" onClick={() => onEdit(entry)}><Pencil size={16} /></IconButton><IconButton label="Delete invitation" onClick={() => onDelete(entry)} destructive><Trash2 size={16} /></IconButton></div></td></tr>;
}

function GuestCard({ entry, onCopy, onWhatsApp, onEdit, onDelete }: { entry: GuestEntry; onCopy: (slug: string) => void; onWhatsApp: (slug: string) => void; onEdit: (entry: GuestEntry) => void; onDelete: (entry: GuestEntry) => void }) {
	const status = statusFor(entry);
	const statusColors = { yes: "bg-[#e3f1df] text-[#35633a]", no: "bg-[#f9e4df] text-[#874336]", pending: "bg-[#f6efda] text-[#715f24]" };
	return <article className="border border-[#dfd3ba] bg-white p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-medium text-[#3d342d]">{entry.display_name}</h3>{entry.group ? <p className="mt-1 text-xs text-[#74675a]">Group: {entry.group.label}</p> : null}</div><span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[status]}`}>{statusLabel(status)}</span></div><dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm"><div><dt className="text-xs uppercase tracking-wide text-[#74675a]">Invited by</dt><dd className="mt-1 capitalize">{entry.invited_by}</dd></div><div><dt className="text-xs uppercase tracking-wide text-[#74675a]">Maximum</dt><dd className="mt-1">{entry.max_guests}</dd></div></dl><div className="mt-4 min-w-0 border-t border-[#eee6d7] pt-3"><p className="text-xs uppercase tracking-wide text-[#74675a]">Invitation</p><p className="mt-1 truncate font-mono text-xs text-[#51442a]">/invite/{entry.invite_slug}</p></div><div className="mt-4 grid grid-cols-2 gap-2"><button type="button" onClick={() => onCopy(entry.invite_slug)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#d7c39f] px-3 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]"><Copy size={16} /> Copy</button><button type="button" onClick={() => onWhatsApp(entry.invite_slug)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#9fbd95] px-3 text-sm font-semibold text-[#35633a] hover:bg-[#e3f1df]"><MessageCircle size={16} /> WhatsApp</button><button type="button" onClick={() => onEdit(entry)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#d7c39f] px-3 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]"><Pencil size={16} /> Edit</button><button type="button" onClick={() => onDelete(entry)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#dcaaa0] px-3 text-sm font-semibold text-[#874336] hover:bg-[#f9e4df]"><Trash2 size={16} /> Delete</button></div></article>;
}

function RsvpMessageRow({ message }: { message: RsvpMessage }) {
	const statusColors = { yes: "bg-[#e3f1df] text-[#35633a]", no: "bg-[#f9e4df] text-[#874336]" };
	return <tr className="border-b border-[#eee6d7] align-top"><td className="px-3 py-4 font-medium text-[#3d342d]">{message.display_name}</td><td className="px-3 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[message.status]}`}>{attendanceLabel(message.status)}</span></td><td className="px-3 py-4 whitespace-pre-wrap break-words leading-6 text-[#51442a]">{message.message}</td></tr>;
}

function RsvpMessageCard({ message }: { message: RsvpMessage }) {
	const statusColors = { yes: "bg-[#e3f1df] text-[#35633a]", no: "bg-[#f9e4df] text-[#874336]" };
	return <article className="border border-[#dfd3ba] bg-white p-4"><div className="flex items-start justify-between gap-3"><h3 className="min-w-0 break-words font-medium text-[#3d342d]">{message.display_name}</h3><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[message.status]}`}>Attending: {attendanceLabel(message.status)}</span></div><p className="mt-4 whitespace-pre-wrap break-words leading-6 text-sm text-[#51442a]">{message.message}</p></article>;
}

function IconButton({ label, onClick, children, destructive = false }: { label: string; onClick: () => void; children: React.ReactNode; destructive?: boolean }) {
	return <button type="button" aria-label={label} title={label} onClick={onClick} className={`grid h-8 w-8 place-items-center rounded-md border ${destructive ? "border-[#dcaaa0] text-[#874336] hover:bg-[#f9e4df]" : "border-[#d7c39f] text-[#51442a] hover:bg-[#f2e8d5]"}`}>{children}</button>;
}

function GuestForm({ kind, weddingId, onClose, onSaved, onError }: { kind: "guest" | "group"; weddingId?: string; onClose: () => void; onSaved: () => Promise<void>; onError: (message: string) => void }) {
	const [saving, setSaving] = useState(false);
	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!weddingId) { onError("A wedding must exist before invitations can be created."); return; }
		const form = new FormData(event.currentTarget);
		const inviteSlug = String(form.get("invite_slug") ?? "").trim();
		if (!inviteSlug) { onError("Invitation slug is required."); return; }
		const members = String(form.get("members") ?? "").split("\n").map((member) => member.trim()).filter(Boolean);
		const payload = { wedding_id: weddingId, display_name: String(form.get("display_name")), label: String(form.get("display_name")), guest_name: nullable(form.get("guest_name")), family_name: nullable(form.get("family_name")), max_guests: Number(form.get("max_guests")), invited_by: form.get("invited_by"), invite_slug: inviteSlug || null, members, rsvp_mode: "group" };
		setSaving(true); onError("");
		try { const response = await fetch(kind === "group" ? "/api/admin/groups" : "/api/admin/guests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }); if (!response.ok) { const responseBody = await response.json().catch(() => null) as { error?: string; details?: string; hint?: string; code?: string } | null; console.error("Failed to save invitation:", { status: response.status, message: responseBody?.error, details: responseBody?.details, hint: responseBody?.hint, code: responseBody?.code }); throw new Error(responseBody?.error || "Unable to save invitation."); } await onSaved(); } catch (submitError) { console.error("Failed to save invitation:", submitError); onError(submitError instanceof Error ? submitError.message : "Unable to save invitation."); } finally { setSaving(false); }
	}
	return <Modal title={kind === "group" ? "Create group invitation" : "Add guest"} onClose={onClose}><form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2"><Field name="display_name" label={kind === "group" ? "Family or group name" : "Display name"} required /><Field name="guest_name" label="Guest name" /><Field name="family_name" label="Family name" /><Field name="max_guests" label="Maximum guests" type="number" defaultValue="1" required /><label className="text-sm font-medium text-[#51442a]">Invited by<select name="invited_by" defaultValue="bride" className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2"><option value="bride">Bride</option><option value="groom">Groom</option></select></label><Field name="invite_slug" label="Invitation slug" required />{kind === "group" ? <label className="sm:col-span-2 text-sm font-medium text-[#51442a]">Group members, one per line<textarea name="members" required rows={5} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label> : null}<div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={onClose} className="px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-lg bg-[#d4af37] px-4 py-2 text-sm font-semibold">{saving ? "Saving..." : "Save invitation"}</button></div></form></Modal>;
}

function EditGuestForm({ entry, onClose, onSaved, onError }: { entry: GuestEntry; onClose: () => void; onSaved: () => Promise<void>; onError: (message: string) => void }) {
	const [saving, setSaving] = useState(false);
	async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); const inviteSlug = String(form.get("invite_slug") ?? "").trim(); if (!inviteSlug) { onError("Invitation slug is required."); return; } setSaving(true); onError(""); try { const guestPayload = { display_name: String(form.get("display_name")), guest_name: nullable(form.get("guest_name")), family_name: nullable(form.get("family_name")), max_guests: Number(form.get("max_guests")), invited_by: form.get("invited_by"), ...(entry.group ? {} : { invite_slug: inviteSlug }) }; const guestResponse = await fetch(`/api/admin/guests/${entry.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(guestPayload) }); if (!guestResponse.ok) { const responseBody = await guestResponse.json().catch(() => null) as { error?: string } | null; throw new Error(responseBody?.error || "Unable to update invitation."); } if (entry.group) { const members = String(form.get("members") ?? "").split("\n").map((member) => member.trim()).filter(Boolean); const groupResponse = await fetch(`/api/admin/groups/${entry.group.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label: String(form.get("display_name")), members, invite_slug: inviteSlug }) }); if (!groupResponse.ok) { const responseBody = await groupResponse.json().catch(() => null) as { error?: string } | null; throw new Error(responseBody?.error || "Invitation updated, but group members could not be saved."); } } await onSaved(); } catch (submitError) { onError(submitError instanceof Error ? submitError.message : "Unable to update invitation."); } finally { setSaving(false); } }
	return <Modal title={`Edit ${entry.group?.label ?? entry.display_name}`} onClose={onClose}><form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2"><Field name="display_name" label="Display name" defaultValue={entry.group?.label ?? entry.display_name} required /><Field name="guest_name" label="Guest name" defaultValue={entry.guest_name ?? ""} /><Field name="family_name" label="Family name" defaultValue={entry.family_name ?? ""} /><Field name="max_guests" label="Maximum guests" type="number" defaultValue={String(entry.max_guests)} required /><label className="text-sm font-medium text-[#51442a]">Invited by<select name="invited_by" defaultValue={entry.invited_by} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2"><option value="bride">Bride</option><option value="groom">Groom</option></select></label><Field name="invite_slug" label="Invitation slug" defaultValue={entry.invite_slug} required />{entry.group ? <label className="sm:col-span-2 text-sm font-medium text-[#51442a]">Group members, one per line<textarea name="members" required rows={5} defaultValue={entry.group.members.map((member) => member.full_name).join("\n")} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label> : null}<div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={onClose} className="px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-lg bg-[#d4af37] px-4 py-2 text-sm font-semibold">{saving ? "Saving..." : "Save changes"}</button></div></form></Modal>;
}

function ImageManager({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void }) {
	const [images, setImages] = useState<ManagedImage[]>([]);
	const [story, setStory] = useState<WeddingContent["story"] | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [editingSlot, setEditingSlot] = useState<(typeof websiteImageSlots)[number] | null>(null);
	const [editingImage, setEditingImage] = useState<ManagedImage | undefined>();
	const [editingStoryImage, setEditingStoryImage] = useState<DynamicStoryImage | null>(null);

	async function loadImages() {
		try {
			const [response, contentResponse] = await Promise.all([fetch("/api/admin/images", { cache: "no-store" }), fetch("/api/admin/settings/content", { cache: "no-store" })]);
			const body = await response.json().catch(() => null) as { images?: ManagedImage[]; error?: string } | null;
			const contentBody = await contentResponse.json().catch(() => null) as { content?: WeddingContent; error?: string } | null;
			if (!response.ok) throw new Error(body?.error ?? "Unable to load image settings.");
			if (!contentResponse.ok || !contentBody?.content) throw new Error(contentBody?.error ?? "Unable to load story images.");
			setImages(body?.images ?? []);
			setStory(contentBody.content.story);
		} catch (loadError) {
			setError(loadError instanceof Error ? loadError.message : "Unable to load image settings.");
		} finally {
			setLoading(false);
		}
	}

	useEffect(() => {
		const loadTimer = window.setTimeout(() => { void loadImages(); }, 0);
		return () => window.clearTimeout(loadTimer);
	}, []);
	const configured = new Map(images.map((image) => [image.key, image]));
	const groups = [...new Set(websiteImageSlots.map((slot) => slot.group).filter((group) => group !== "Our Story"))];
	const storyEntries = storyImageEntries(story);

	return <><Modal title="Edit Images" onClose={onClose}><div className="space-y-7"><p className="text-sm text-[#62594f]">Choose an image, review its preview, then save it to make the replacement live.</p>{error ? <p className="rounded-lg bg-[#fdf1ee] px-3 py-2 text-sm text-[#874336]">{error}</p> : null}{loading ? <p className="text-sm text-[#74675a]">Loading images...</p> : <><section><h3 className="border-b border-[#dfd3ba] pb-2 font-display text-xl text-[#3d342d]">Our Story</h3><div className="mt-3 grid gap-3">{storyEntries.map((entry) => entry.kind === "built-in" ? <ImageSlotEditor key={entry.storyId} slot={entry.slot} image={configured.get(entry.slot.key)} onEdit={() => { setEditingSlot(entry.slot); setEditingImage(configured.get(entry.slot.key)); }} onChanged={async (message) => { setError(""); await loadImages(); onSaved(message); }} onError={setError} /> : <DynamicStoryImageEditor key={entry.story.storyId} story={entry.story} onEdit={() => setEditingStoryImage(entry.story)} onChanged={async (message) => { setError(""); await loadImages(); onSaved(message); }} onError={setError} />)}</div></section>{groups.map((group) => <section key={group}><h3 className="border-b border-[#dfd3ba] pb-2 font-display text-xl text-[#3d342d]">{group}</h3><div className="mt-3 grid gap-3">{websiteImageSlots.filter((slot) => slot.group === group).map((slot) => <ImageSlotEditor key={slot.key} slot={slot} image={configured.get(slot.key)} onEdit={() => { setEditingSlot(slot); setEditingImage(configured.get(slot.key)); }} onChanged={async (message) => { setError(""); await loadImages(); onSaved(message); }} onError={setError} />)}</div></section>)}</>}</div></Modal>{editingSlot ? <ImageEditor slot={editingSlot} image={editingImage} onClose={() => { setEditingSlot(null); setEditingImage(undefined); }} onSaved={async (message) => { await loadImages(); onSaved(message); setEditingSlot(null); setEditingImage(undefined); }} /> : null}{editingStoryImage ? <ImageEditor slot={{ key: `story-${editingStoryImage.storyId}`, label: editingStoryImage.label, fallbackSrc: null, cropAspect: 1, outputWidth: 1120 }} storyId={editingStoryImage.storyId} sourceOverride={editingStoryImage.url} onClose={() => setEditingStoryImage(null)} onSaved={async (message) => { await loadImages(); onSaved(message); setEditingStoryImage(null); }} /> : null}</>;
}

function ImageSlotEditor({ slot, image, onEdit, onChanged, onError }: { slot: (typeof websiteImageSlots)[number]; image?: ManagedImage; onEdit: () => void; onChanged: (message: string) => Promise<void>; onError: (message: string) => void }) {
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const currentUrl = image?.url ?? slot.fallbackSrc;

	useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

	async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0] ?? null;
		onError("");
		if (!file) return;
		if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) {
			onError("Choose a valid JPG, PNG, or WebP image smaller than 10 MB.");
			event.target.value = "";
			return;
		}
		const url = URL.createObjectURL(file);
		const candidate = new window.Image();
		candidate.onload = () => { setSelectedFile(file); setPreviewUrl(url); };
		candidate.onerror = () => { URL.revokeObjectURL(url); onError("This image could not be read. Choose a different file."); event.target.value = ""; };
		candidate.src = url;
	}

	async function save() {
		if (!selectedFile) return;
		setSaving(true);
		onError("");
		try {
			const data = new FormData();
			data.set("key", slot.key);
			data.set("image", selectedFile);
			const response = await fetch("/api/admin/images", { method: "POST", body: data });
			const body = await response.json().catch(() => null) as { error?: string } | null;
			if (!response.ok) throw new Error(body?.error ?? "Unable to save image.");
			setSelectedFile(null);
			setPreviewUrl(null);
			await onChanged(`${slot.label} saved.`);
		} catch (saveError) {
			onError(saveError instanceof Error ? saveError.message : "Unable to save image.");
		} finally { setSaving(false); }
	}

	async function reset() {
		if (!image || !window.confirm(`Reset ${slot.label.toLowerCase()} to its original image?`)) return;
		setSaving(true);
		onError("");
		try {
			const response = await fetch(`/api/admin/images?key=${encodeURIComponent(slot.key)}`, { method: "DELETE" });
			const body = await response.json().catch(() => null) as { error?: string } | null;
			if (!response.ok) throw new Error(body?.error ?? "Unable to reset image.");
			await onChanged(`${slot.label} reset to the original image.`);
		} catch (resetError) {
			onError(resetError instanceof Error ? resetError.message : "Unable to reset image.");
		} finally { setSaving(false); }
	}

	return <div className="flex flex-col gap-3 border border-[#dfd3ba] p-3 sm:flex-row sm:items-center"><div className="relative h-20 w-28 shrink-0 overflow-hidden border border-[#d7c39f] bg-[#f2e8d5]">{previewUrl || currentUrl ? <Image src={previewUrl ?? currentUrl ?? ""} alt="" fill unoptimized sizes="112px" className="object-cover" /> : <span className="grid h-full place-items-center text-xs text-[#74675a]">No image</span>}</div><div className="min-w-0 flex-1"><p className="font-medium text-[#3d342d]">{slot.label}</p><p className="mt-0.5 truncate text-xs text-[#74675a]">{selectedFile?.name ?? image?.original_filename ?? "Original website image"}</p><input id={`image-${slot.key}`} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={chooseFile} className="sr-only" /><div className="mt-2 flex flex-wrap gap-2"><label htmlFor={`image-${slot.key}`} className="cursor-pointer rounded-lg border border-[#b89d60] px-3 py-1.5 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]">Replace image</label><button type="button" onClick={onEdit} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg border border-[#b89d60] px-3 py-1.5 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5] disabled:opacity-60"><Pencil size={14} /> Edit image</button>{selectedFile ? <button type="button" onClick={save} disabled={saving} className="rounded-lg bg-[#d4af37] px-3 py-1.5 text-sm font-semibold text-[#2e261f] disabled:opacity-60">{saving ? "Saving..." : "Save replacement"}</button> : null}{image ? <button type="button" onClick={reset} disabled={saving} className="rounded-lg border border-[#dcaaa0] px-3 py-1.5 text-sm font-semibold text-[#874336] hover:bg-[#f9e4df] disabled:opacity-60">Reset to original</button> : null}</div></div></div>;
}

function DynamicStoryImageEditor({ story, onEdit, onChanged, onError }: { story: DynamicStoryImage; onEdit: () => void; onChanged: (message: string) => Promise<void>; onError: (message: string) => void }) {
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);

	useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
	function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0] ?? null;
		onError("");
		if (!file) return;
		if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) { onError("Choose a valid JPG, PNG, or WebP image smaller than 10 MB."); event.target.value = ""; return; }
		setSelectedFile(file);
		setPreviewUrl(URL.createObjectURL(file));
	}
	async function save() {
		if (!selectedFile) return;
		setSaving(true); onError("");
		try {
			const form = new FormData(); form.set("storyId", story.storyId); form.set("image", selectedFile);
			const response = await fetch("/api/admin/story-images", { method: "POST", body: form });
			const body = await response.json().catch(() => null) as { error?: string } | null;
			if (!response.ok) throw new Error(body?.error ?? "Unable to save story image.");
			setSelectedFile(null); setPreviewUrl(null); await onChanged(`${story.label} saved.`);
		} catch (saveError) { onError(saveError instanceof Error ? saveError.message : "Unable to save story image."); } finally { setSaving(false); }
	}
	return <div className="flex flex-col gap-3 border border-[#dfd3ba] p-3 sm:flex-row sm:items-center"><div className="relative h-20 w-28 shrink-0 overflow-hidden border border-[#d7c39f] bg-[#f2e8d5]"><Image src={previewUrl ?? story.url} alt="" fill unoptimized sizes="112px" className="object-cover" /></div><div className="min-w-0 flex-1"><p className="font-medium text-[#3d342d]">{story.label}</p><p className="mt-0.5 truncate text-xs text-[#74675a]">{selectedFile?.name ?? "Custom story image"}</p><input id={`story-image-${story.storyId}`} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={chooseFile} className="sr-only" /><div className="mt-2 flex flex-wrap gap-2"><label htmlFor={`story-image-${story.storyId}`} className="cursor-pointer rounded-lg border border-[#b89d60] px-3 py-1.5 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]">Replace image</label><button type="button" onClick={onEdit} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg border border-[#b89d60] px-3 py-1.5 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5] disabled:opacity-60"><Pencil size={14} />Edit image</button>{selectedFile ? <button type="button" onClick={save} disabled={saving} className="rounded-lg bg-[#d4af37] px-3 py-1.5 text-sm font-semibold text-[#2e261f] disabled:opacity-60">{saving ? "Saving..." : "Save replacement"}</button> : null}</div></div></div>;
}

function ImageEditor({ slot, image, storyId, sourceOverride, onClose, onSaved }: { slot: EditableImageSlot; image?: ManagedImage; storyId?: string; sourceOverride?: string; onClose: () => void; onSaved: (message: string) => Promise<void> }) {
	const source = sourceOverride ?? image?.url ?? slot.fallbackSrc!;
	const [crop, setCrop] = useState({ x: 0, y: 0 });
	const [zoom, setZoom] = useState(1);
	const [rotation, setRotation] = useState(0);
	const [cropPixels, setCropPixels] = useState<Area | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const outputHeight = Math.round(slot.outputWidth / slot.cropAspect);

	function resetEdits() { setCrop({ x: 0, y: 0 }); setZoom(1); setRotation(0); }
	function rotate(by: number) { setRotation((current) => (current + by + 360) % 360); }

	async function saveEdits() {
		if (!cropPixels) { setError("The crop area is still loading. Please try again."); return; }
		setSaving(true);
		setError("");
		try {
			const blob = await cropImageToWebp({ source, crop: cropPixels, rotation, outputWidth: slot.outputWidth, outputHeight });
			const form = new FormData();
			if (storyId) form.set("storyId", storyId); else form.set("key", slot.key);
			form.set("image", new File([blob], `${slot.key}-edited.webp`, { type: "image/webp" }));
			const response = await fetch(storyId ? "/api/admin/story-images" : "/api/admin/images", { method: "POST", body: form });
			const body = await response.json().catch(() => null) as { error?: string } | null;
			if (!response.ok) throw new Error(body?.error ?? "Unable to save image edits.");
			await onSaved(`${slot.label} edits saved.`);
		} catch (saveError) {
			setError(saveError instanceof Error ? saveError.message : "Unable to save image edits.");
		} finally { setSaving(false); }
	}

	return <Modal title={`Edit ${slot.label}`} onClose={onClose} wide><div className="space-y-5"><div className="relative mx-auto h-[min(56dvh,34rem)] w-full max-w-2xl overflow-hidden bg-[#2f2a27]" style={{ aspectRatio: slot.cropAspect }}><Cropper image={source} crop={crop} zoom={zoom} rotation={rotation} aspect={slot.cropAspect} minZoom={1} maxZoom={3} showGrid onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_, pixels) => setCropPixels(pixels)} /></div><div className="mx-auto max-w-2xl"><div className="flex items-center gap-3"><button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => setZoom((current) => Math.max(1, Number((current - 0.1).toFixed(1))))} className="grid h-9 w-9 place-items-center rounded-lg border border-[#b89d60] text-[#51442a] hover:bg-[#f2e8d5]"><ZoomOut size={17} /></button><label className="flex flex-1 items-center gap-3 text-sm font-medium text-[#51442a]"><span>Zoom</span><input aria-label="Zoom" type="range" min="1" max="3" step="0.01" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="w-full accent-[#b89d60]" /></label><button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => setZoom((current) => Math.min(3, Number((current + 0.1).toFixed(1))))} className="grid h-9 w-9 place-items-center rounded-lg border border-[#b89d60] text-[#51442a] hover:bg-[#f2e8d5]"><ZoomIn size={17} /></button></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><button type="button" onClick={() => rotate(-90)} className="inline-flex items-center gap-2 rounded-lg border border-[#b89d60] px-3 py-2 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]"><RotateCcw size={16} /> Rotate left</button><button type="button" onClick={() => rotate(90)} className="inline-flex items-center gap-2 rounded-lg border border-[#b89d60] px-3 py-2 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]"><RotateCw size={16} /> Rotate right</button><button type="button" onClick={resetEdits} disabled={saving} className="inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold text-[#74675a] hover:text-[#51442a]"><RotateCcw size={16} /> Reset edits</button></div><div className="flex gap-2"><button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 text-sm font-semibold text-[#51442a]">Cancel</button><button type="button" onClick={saveEdits} disabled={saving || !cropPixels} className="inline-flex items-center gap-2 rounded-lg bg-[#d4af37] px-4 py-2 text-sm font-semibold text-[#2e261f] disabled:opacity-60"><Save size={16} /> {saving ? "Saving image..." : "Save changes"}</button></div></div>{error ? <p className="mt-4 rounded-lg bg-[#fdf1ee] px-3 py-2 text-sm text-[#874336]">{error}</p> : null}</div></div></Modal>;
}

function MusicForm({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void }) {
	const [currentMusic, setCurrentMusic] = useState<MusicInfo | null>(null);
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const audioRef = useRef<HTMLAudioElement | null>(null);

	useEffect(() => {
		const loadTimer = window.setTimeout(() => {
			void (async () => {
				try {
					const response = await fetch("/api/admin/settings/music", { cache: "no-store" });
					const body = await response.json().catch(() => null) as { music?: MusicInfo | null; error?: string } | null;
					if (!response.ok) throw new Error(body?.error ?? "Unable to load music settings.");
					setCurrentMusic(body?.music ?? null);
				} catch (loadError) {
					setError(loadError instanceof Error ? loadError.message : "Unable to load music settings.");
				} finally {
					setLoading(false);
				}
			})();
		}, 0);

		return () => {
			window.clearTimeout(loadTimer);
			stopPreview();
		};
	}, []);

	function stopPreview() {
		if (!audioRef.current) return;
		audioRef.current.pause();
		audioRef.current.src = "";
		audioRef.current = null;
	}

	function preview(source: string) {
		stopPreview();
		const audio = new Audio(source);
		audioRef.current = audio;
		void audio.play().catch(() => setError("Unable to preview this audio file."));
	}

	function previewCurrent() {
		if (!currentMusic) return;
		preview(currentMusic.isLegacy ? "/audio/wedding-music.mp3" : storagePublicUrl("wedding-assets", currentMusic.path));
	}

	function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0] ?? null;
		setError("");
		if (!file) { setSelectedFile(null); return; }
		if (file.type !== "audio/mpeg" && !file.name.toLowerCase().endsWith(".mp3")) {
			setSelectedFile(null);
			setError("Unsupported file. Please choose an MP3 audio file.");
			event.target.value = "";
			return;
		}
		setSelectedFile(file);
	}

	async function saveMusic() {
		if (!selectedFile) { setError("Choose an MP3 file before saving."); return; }
		setSaving(true);
		setError("");
		try {
			const form = new FormData();
			form.set("music", selectedFile);
			const response = await fetch("/api/admin/settings/music", { method: "POST", body: form });
			const body = await response.json().catch(() => null) as { music?: MusicInfo | null; error?: string } | null;
			if (!response.ok) throw new Error(body?.error ?? "Unable to save music.");
			setCurrentMusic(body?.music ?? null);
			onSaved("Wedding music saved.");
		} catch (saveError) {
			setError(saveError instanceof Error ? saveError.message : "Unable to save music.");
		} finally {
			setSaving(false);
		}
	}

	async function removeMusic() {
		if (!currentMusic || !window.confirm("Remove the current wedding music?")) return;
		setSaving(true);
		setError("");
		try {
			const response = await fetch("/api/admin/settings/music", { method: "DELETE" });
			const body = await response.json().catch(() => null) as { error?: string } | null;
			if (!response.ok) throw new Error(body?.error ?? "Unable to remove music.");
			stopPreview();
			setCurrentMusic(null);
			onSaved("Wedding music removed.");
		} catch (removeError) {
			setError(removeError instanceof Error ? removeError.message : "Unable to remove music.");
		} finally {
			setSaving(false);
		}
	}

	function close() { stopPreview(); onClose(); }

	return <Modal title="Edit Music" onClose={close}><div className="space-y-5"><div><p className="text-sm font-medium text-[#51442a]">Current music</p>{loading ? <p className="mt-1 text-sm text-[#74675a]">Loading music...</p> : currentMusic ? <div className="mt-2 flex flex-wrap items-center gap-3"><p className="text-sm text-[#3d342d]">{currentMusic.filename}</p><button type="button" onClick={previewCurrent} className="rounded-lg border border-[#b89d60] px-3 py-1.5 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]">Preview / Play</button></div> : <p className="mt-1 text-sm text-[#74675a]">No music configured.</p>}</div><label className="block text-sm font-medium text-[#51442a]">Upload new MP3<input type="file" accept="audio/mpeg,.mp3" onChange={chooseFile} className="mt-2 block w-full text-sm text-[#62594f] file:mr-3 file:rounded-lg file:border-0 file:bg-[#f2e8d5] file:px-3 file:py-2 file:text-sm file:font-semibold file:text-[#51442a]" /></label>{selectedFile ? <div className="rounded-lg bg-[#f6efda] px-3 py-2 text-sm text-[#51442a]"><span className="font-medium">Selected file:</span> {selectedFile.name}<button type="button" onClick={() => preview(URL.createObjectURL(selectedFile))} className="ml-3 font-semibold text-[#715f24] underline">Preview</button></div> : null}{error ? <p className="rounded-lg bg-[#fdf1ee] px-3 py-2 text-sm text-[#874336]">{error}</p> : null}<div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dfd3ba] pt-4"><button type="button" disabled={!currentMusic || saving} onClick={removeMusic} className="rounded-lg border border-[#dcaaa0] px-3 py-2 text-sm font-semibold text-[#874336] hover:bg-[#f9e4df] disabled:cursor-not-allowed disabled:opacity-50">Remove music</button><div className="flex gap-2"><button type="button" onClick={close} disabled={saving} className="px-4 py-2 text-sm">Cancel</button><button type="button" disabled={!selectedFile || saving} onClick={saveMusic} className="rounded-lg bg-[#d4af37] px-4 py-2 text-sm font-semibold text-[#2e261f] disabled:cursor-not-allowed disabled:opacity-60">{saving ? "Saving..." : "Save music"}</button></div></div></div></Modal>;
}

type DetailSection = "verse" | "invitation" | "date" | "countdown" | "story" | "location" | "gifts" | "rsvp" | "footer";
type EditorField = { path: string; label: string; multiline?: boolean };

const detailEditors: Record<DetailSection, { label: string; fields: EditorField[] }> = {
	verse: { label: "Edit Verse", fields: [{ path: "verse.text", label: "Arabic verse text", multiline: true }, { path: "verse.reference", label: "Verse reference" }] },
	invitation: { label: "Edit Invitation Section", fields: [{ path: "invitation.eyebrow", label: "Family introduction" }, { path: "invitation.groomParents", label: "Groom parents" }, { path: "invitation.groomFamilyName", label: "Groom family name" }, { path: "invitation.brideParents", label: "Bride parents" }, { path: "invitation.brideFamilyName", label: "Bride family name" }, { path: "invitation.groomName", label: "Groom name" }, { path: "invitation.brideName", label: "Bride name" }, { path: "invitation.inviteLine", label: "Invitation line" }, { path: "invitation.celebrationLine", label: "Celebration line" }] },
	date: { label: "Edit Date", fields: [{ path: "invitation.dateLabel", label: "Date introduction" }] },
	countdown: { label: "Edit Countdown", fields: [{ path: "countdown.heading", label: "Title" }, { path: "countdown.subtitle", label: "Subtitle" }, { path: "countdown.days", label: "Days label" }, { path: "countdown.hours", label: "Hours label" }, { path: "countdown.minutes", label: "Minutes label" }, { path: "countdown.seconds", label: "Seconds label" }] },
	story: { label: "Edit Our Story", fields: [{ path: "story.heading", label: "Section title" }] },
	location: { label: "Edit Location", fields: [{ path: "location.heading", label: "Section title" }, { path: "location.ceremonyLabel", label: "Ceremony label" }, { path: "location.receptionLabel", label: "Reception label" }, { path: "location.addressLabel", label: "Address label" }, { path: "location.ceremonyMapLabel", label: "Ceremony map button text" }, { path: "location.receptionMapLabel", label: "Reception map button text" }, { path: "location.mapLabel", label: "Default map button text" }] },
	gifts: { label: "Edit Wedding Gifts", fields: [{ path: "gifts.heading", label: "Section title" }, { path: "gifts.body", label: "Message", multiline: true }, { path: "gifts.whishLabel", label: "Whish label" }, { path: "gifts.numberLabel", label: "Number label" }, { path: "gifts.brideNumber", label: "Bride Whish number" }, { path: "gifts.groomNumber", label: "Groom Whish number" }] },
rsvp: {
  label: "Edit RSVP",
  fields: [
    {
      path: "rsvp.eyebrow",
      label: "Eyebrow",
    },
    {
      path: "rsvp.heading",
      label: "Title",
    },
    {
      path: "rsvp.deadlineText",
      label: "RSVP deadline text",
    },
    {
      path: "rsvp.yes",
      label: "Coming label",
    },
    {
      path: "rsvp.no",
      label: "Not coming label",
    },
    {
      path: "rsvp.guestCountLabel",
      label: "Guest count label",
    },
    {
      path: "rsvp.attendeesLabel",
      label: "Attendee instruction",
    },
    {
      path: "rsvp.messageLabel",
      label: "Message label",
    },
    {
      path: "rsvp.submit",
      label: "Submit text",
    },
    {
      path: "rsvp.update",
      label: "Update text",
    },
    {
      path: "rsvp.confirmationTitle",
      label: "Success title",
    },
    {
      path: "rsvp.confirmationYes",
      label: "Coming success message",
    },
    {
      path: "rsvp.confirmationNo",
      label: "Not coming success message",
    },
    {
      path: "rsvp.editCta",
      label: "Edit response text",
    },
  ],
},	footer: { label: "Edit Footer", fields: [{ path: "footer.heading", label: "Title" }, { path: "footer.message", label: "Closing message", multiline: true }, { path: "footer.signature", label: "Couple names / signature" }] },
};

function getAtPath(value: unknown, path: string): string {
	return path.split(".").reduce<unknown>((current, part) => current && typeof current === "object" ? (current as Record<string, unknown>)[part] : "", value) as string ?? "";
}

function setAtPath(content: WeddingContent, path: string, value: string | boolean | number): WeddingContent {
	const next = structuredClone(content) as Record<string, unknown>;
	const parts = path.split(".");
	let target: Record<string, unknown> = next;
	parts.slice(0, -1).forEach((part) => { target = target[part] as Record<string, unknown>; });
	target[parts.at(-1)!] = value;
	return next as WeddingContent;
}

/** Convert a stored ISO timestamp to a local `datetime-local` input value. */
function toLocalInputValue(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "";
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Convert a local `datetime-local` input value back to a stored ISO timestamp. */
function fromLocalInputValue(value: string): string {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

function StoryPointListItem({ item, index, onUpdate, onRemove }: { item: WeddingContent["story"]["items"][number]; index: number; onUpdate: (index: number, path: "title" | "date" | "showTitle", value: string | boolean) => void; onRemove: (index: number) => void }) {
	const dragControls = useDragControls();
	return <Reorder.Item value={item} dragListener={false} dragControls={dragControls} whileDrag={{ scale: 1.015, zIndex: 1, boxShadow: "0 8px 20px rgba(79, 62, 35, 0.18)" }} className="relative grid gap-2 rounded-md border border-[#dfd3ba] bg-white p-3"><div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><button type="button" title="Drag to reorder story" aria-label="Drag to reorder story" onPointerDown={(event) => dragControls.start(event)} className="grid h-8 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-md border border-[#d7c39f] text-[#74675a] active:cursor-grabbing"><GripVertical size={17} /></button><p className="min-w-0 truncate text-sm font-medium text-[#51442a]">Story point {index + 1}</p></div><button type="button" title="Delete story" aria-label="Delete story" onClick={() => onRemove(index)} className="grid h-8 w-8 place-items-center rounded-md border border-[#dcaaa0] text-[#874336]"><Trash2 size={16} /></button></div><label className="block text-sm font-medium text-[#51442a]">Title<input value={item.title} onChange={(event) => onUpdate(index, "title", event.target.value)} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label><label className="block text-sm font-medium text-[#51442a]">Date<input value={item.date} onChange={(event) => onUpdate(index, "date", event.target.value)} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label><label className="flex items-center gap-2 text-sm font-medium text-[#51442a]"><input type="checkbox" checked={item.showTitle ?? true} onChange={(event) => onUpdate(index, "showTitle", event.target.checked)} />Show title</label></Reorder.Item>;
}

function StoryPointManager({ content, onChange }: { content: WeddingContent; onChange: (content: WeddingContent) => void }) {
	const [adding, setAdding] = useState(false);
	const [title, setTitle] = useState("");
	const [date, setDate] = useState("");
	const [showTitle, setShowTitle] = useState(true);
	const [image, setImage] = useState<File | null>(null);
	const [uploading, setUploading] = useState(false);
	const [error, setError] = useState("");

	function updateItem(index: number, path: "title" | "date" | "showTitle", value: string | boolean) {
		onChange(setAtPath(content, `story.items.${index}.${path}`, value));
	}


	function reorder(items: WeddingContent["story"]["items"]) {
		onChange({ ...content, story: { ...content.story, items: items.map((item, index) => ({ ...item, order: index })) } });
	}

	function remove(index: number) {
		const item = content.story.items[index];
		if (!item || !window.confirm(`Delete ${item.title || "this story point"}?`)) return;
		onChange({ ...content, story: { ...content.story, items: content.story.items.filter((_, itemIndex) => itemIndex !== index).map((story, itemIndex) => ({ ...story, order: itemIndex })) } });
	}

	async function add() {
		if (!title.trim() || !date.trim() || !image) { setError("Add a title, date, and image."); return; }
		setUploading(true);
		setError("");
		try {
			const form = new FormData();
			form.set("image", image);
			const response = await fetch("/api/admin/story-images", { method: "POST", body: form });
			const body = await response.json().catch(() => null) as { storagePath?: string; storageBucket?: string; error?: string } | null;
			if (!response.ok || !body?.storagePath || !body.storageBucket) throw new Error(body?.error ?? "Unable to upload the story image.");
			const items = [...content.story.items, { id: crypto.randomUUID(), title: title.trim(), date: date.trim(), show: true, showTitle, imagePath: body.storagePath, imageBucket: body.storageBucket, imageOffsetX: 0, imageOffsetY: 0, titleOffsetX: 0, titleOffsetY: 0, dateOffsetX: 0, dateOffsetY: 0, order: content.story.items.length }];
			onChange({ ...content, story: { ...content.story, items } });
			setTitle(""); setDate(""); setShowTitle(true); setImage(null); setAdding(false);
		} catch (addError) {
			setError(addError instanceof Error ? addError.message : "Unable to add the story.");
		} finally {
			setUploading(false);
		}
	}

	return <div className="space-y-3 rounded-lg border border-[#d7c39f] p-3"><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-[#51442a]">Story points</p><button type="button" onClick={() => { setAdding(true); setError(""); }} className="inline-flex items-center gap-2 rounded-md border border-[#b89d60] px-3 py-1.5 text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]"><Plus size={16} />Add Story</button></div><Reorder.Group axis="y" values={content.story.items} onReorder={reorder} className="space-y-2"><>{content.story.items.map((item, index) => <StoryPointListItem key={item.id ?? index} item={item} index={index} onUpdate={updateItem} onRemove={remove} />)}</></Reorder.Group>{adding ? <div className="grid gap-3 border-t border-[#dfd3ba] pt-3"><p className="text-sm font-semibold text-[#51442a]">New story</p><label className="block text-sm font-medium text-[#51442a]">Title<input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label><label className="block text-sm font-medium text-[#51442a]">Date<input value={date} onChange={(event) => setDate(event.target.value)} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label><label className="block text-sm font-medium text-[#51442a]">Image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm text-[#62594f] file:mr-3 file:rounded-lg file:border-0 file:bg-[#f2e8d5] file:px-3 file:py-2 file:text-sm file:font-semibold file:text-[#51442a]" /></label><label className="flex items-center gap-2 text-sm font-medium text-[#51442a]"><input type="checkbox" checked={showTitle} onChange={(event) => setShowTitle(event.target.checked)} />Show title</label>{error ? <p className="text-sm text-[#874336]">{error}</p> : null}<div className="flex justify-end gap-2"><button type="button" disabled={uploading} onClick={() => setAdding(false)} className="px-3 py-2 text-sm">Cancel</button><button type="button" disabled={uploading} onClick={() => void add()} className="rounded-lg bg-[#d4af37] px-3 py-2 text-sm font-semibold text-[#2e261f] disabled:opacity-60">{uploading ? "Uploading..." : "Add Story"}</button></div></div> : null}</div>;
}

function WeddingDetailsManager({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void }) {
	const [content, setContent] = useState<WeddingContent | null>(null);
	const [savedContent, setSavedContent] = useState<WeddingContent | null>(null);
	const [defaults, setDefaults] = useState<WeddingContent | null>(null);
	const [storyImages, setStoryImages] = useState<StoryImageSources | null>(null);
	const [selectedStoryElement, setSelectedStoryElement] = useState<StoryElementSelection | null>(null);
	const [weddingDate, setWeddingDate] = useState("");
	const [events, setEvents] = useState<WeddingEvent[]>([]);
	const [section, setSection] = useState<DetailSection | null>(null);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	useEffect(() => { const timer = window.setTimeout(() => { void (async () => { try { const [contentResponse, imagesResponse] = await Promise.all([fetch("/api/admin/settings/content", { cache: "no-store" }), fetch("/api/admin/images", { cache: "no-store" })]); const body = await contentResponse.json().catch(() => null) as { content?: WeddingContent; defaults?: WeddingContent; weddingDate?: string; events?: WeddingEvent[]; error?: string } | null; const imagesBody = await imagesResponse.json().catch(() => null) as { images?: ManagedImage[]; error?: string } | null; if (!contentResponse.ok || !body?.content || !body.defaults) throw new Error(body?.error ?? "Unable to load wedding details."); if (!imagesResponse.ok) throw new Error(imagesBody?.error ?? "Unable to load story images."); setContent(body.content); setSavedContent(body.content); setDefaults(body.defaults); setStoryImages(storyImageSources(imagesBody?.images ?? [])); setWeddingDate((body.weddingDate ?? "").slice(0, 10)); setEvents(body.events ?? []); } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Unable to load wedding details."); } finally { setLoading(false); } })(); }, 0); return () => window.clearTimeout(timer); }, []);

	async function save() { if (!content) return; setSaving(true); setError(""); try { const response = await fetch("/api/admin/settings/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, weddingDate, events }) }); const body = await response.json().catch(() => null) as { error?: string } | null; if (!response.ok) throw new Error(body?.error ?? "Unable to save wedding details."); setSavedContent(content); onSaved(`${section ? detailEditors[section].label : "Wedding details"} saved.`); } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Unable to save wedding details."); } finally { setSaving(false); } }

	function cancelSection() { if (section === "story" && content && savedContent) { setContent({ ...content, story: savedContent.story }); setSelectedStoryElement(null); } setSection(null); }

	function updateStoryElementOffset(storyId: string, element: StoryElement, offsetX: number, offsetY: number) {
		if (!content) return;
		const itemIndex = content.story.items.findIndex((item) => item.id === storyId);
		if (itemIndex === -1 || !content.story.items[itemIndex]) return;
		setContent(setAtPath(setAtPath(content, `story.items.${itemIndex}.${element}OffsetX`, Math.max(-88, Math.min(88, offsetX))), `story.items.${itemIndex}.${element}OffsetY`, Math.max(-88, Math.min(88, offsetY))));
	}

	function updateEvent(eventId: string, patch: Partial<WeddingEvent>) {
		setEvents((current) => current.map((event) => event.id === eventId ? { ...event, ...patch } : event));
	}

	if (!section) return <Modal title="Edit Wedding Details" onClose={onClose}><div className="space-y-5"><p className="text-sm text-[#62594f]">Edit text, labels, visibility, date, and Whish numbers. Images and music remain in their dedicated editors.</p>{error ? <p className="rounded-lg bg-[#fdf1ee] px-3 py-2 text-sm text-[#874336]">{error}</p> : null}{loading ? <p className="text-sm text-[#74675a]">Loading wedding details...</p> : <div className="grid gap-3 sm:grid-cols-2">{(Object.keys(detailEditors) as DetailSection[]).map((key) => <button key={key} type="button" onClick={() => setSection(key)} className="min-h-12 rounded-lg border border-[#d7c39f] px-4 py-3 text-left text-sm font-semibold text-[#51442a] hover:bg-[#f2e8d5]">{detailEditors[key].label}</button>)}</div>}</div></Modal>;
	const editor = detailEditors[section];
	const visibilityPath = section === "verse" ? "verse.show" : section === "date" ? "invitation.showDate" : section === "invitation" ? undefined : `${section}.show`;
	const selectedStoryTitle = selectedStoryElement && content ? content.story.items.find((item) => item.id === selectedStoryElement.storyId)?.title || "Story" : "";
	return (
		<Modal title={editor.label} onClose={cancelSection}>
			<div className="space-y-4">
				{error ? <p className="rounded-lg bg-[#fdf1ee] px-3 py-2 text-sm text-[#874336]">{error}</p> : null}
				{section === "story" && content && storyImages ? <><div className="mx-auto w-full max-w-md overflow-hidden border border-[#d7c39f] bg-[#fffdf9]"><OurStory content={content.story} imageSources={storyImages} selectedElement={selectedStoryElement} onStoryElementSelect={(storyId, element) => setSelectedStoryElement({ storyId, element })} onStoryElementOffsetChange={updateStoryElementOffset} /></div>{selectedStoryElement ? <div className="mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg border border-[#d7c39f] bg-[#f6efda] px-3 py-2"><p className="text-sm font-semibold text-[#51442a]">Selected: {selectedStoryTitle} {selectedStoryElement.element}</p><button type="button" onClick={() => updateStoryElementOffset(selectedStoryElement.storyId, selectedStoryElement.element, 0, 0)} className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-[#715f24] hover:text-[#51442a]"><RotateCcw size={16} />Reset selected position</button></div> : null}</> : null}
				{section === "date" ? <label className="block text-sm font-medium text-[#51442a]">Wedding date<input type="date" value={weddingDate} onChange={(event) => setWeddingDate(event.target.value)} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label> : null}
				{visibilityPath && content ? <label className="flex items-center gap-3 text-sm font-medium text-[#51442a]"><input type="checkbox" checked={Boolean(getAtPath(content, visibilityPath))} onChange={(event) => setContent(setAtPath(content, visibilityPath, event.target.checked))} className="h-4 w-4 accent-[#b89d60]" /> Show this section</label> : null}
				{section === "invitation" && content ? <fieldset className="rounded-lg border border-[#d7c39f] p-3"><legend className="px-1 text-sm font-medium text-[#51442a]">Invitation style</legend><label className="mt-2 flex cursor-pointer items-start gap-3 text-sm text-[#51442a]"><input type="radio" name="invitation-layout" checked={content.invitation.layout === "personalized"} onChange={() => setContent(setAtPath(content, "invitation.layout", "personalized"))} className="mt-0.5 h-4 w-4 accent-[#b89d60]" /><span><span className="block font-semibold">Personalized</span><span className="block text-[#74675a]">Invitation line, guest name, celebration line</span></span></label><label className="mt-3 flex cursor-pointer items-start gap-3 text-sm text-[#51442a]"><input type="radio" name="invitation-layout" checked={content.invitation.layout === "combined"} onChange={() => setContent(setAtPath(content, "invitation.layout", "combined"))} className="mt-0.5 h-4 w-4 accent-[#b89d60]" /><span><span className="block font-semibold">Combined</span><span className="block text-[#74675a]">Invitation line and celebration line as one sentence</span></span></label></fieldset> : null}
				{section === "story" && content ? <div className="grid gap-2 rounded-lg bg-[#f2e8d5] p-3 text-sm text-[#51442a]">{content.story.items.map((item, index) => <label key={index} className="flex items-center justify-between gap-3"><span>{item.title || `Story point ${index + 1}`}</span><input type="checkbox" checked={item.show} onChange={(event) => setContent(setAtPath(content, `story.items.${index}.show`, event.target.checked))} className="h-4 w-4 accent-[#b89d60]" /></label>)}</div> : null}
				{section === "story" && content ? <StoryPointManager content={content} onChange={setContent} /> : null}
				{section === "location" && content ? <div className="grid gap-4"><div className="flex flex-wrap gap-4 text-sm font-medium text-[#51442a]"><label className="flex items-center gap-2"><input type="checkbox" checked={content.location.showCeremony} onChange={(event) => setContent(setAtPath(content, "location.showCeremony", event.target.checked))} /> Show ceremony</label><label className="flex items-center gap-2"><input type="checkbox" checked={content.location.showReception} onChange={(event) => setContent(setAtPath(content, "location.showReception", event.target.checked))} /> Show reception</label></div>{events.map((event) => <LocationEventFields key={event.id} event={event} label={event.kind === "ceremony" ? content.location.ceremonyLabel : content.location.receptionLabel} onChange={updateEvent} />)}</div> : null}
				{content ? editor.fields.map((field) => <label key={field.path} className="block text-sm font-medium text-[#51442a]">{field.label}{field.multiline ? <textarea value={getAtPath(content, field.path)} onChange={(event) => setContent(setAtPath(content, field.path, event.target.value))} rows={4} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /> : <input value={getAtPath(content, field.path)} onChange={(event) => setContent(setAtPath(content, field.path, event.target.value))} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" />}</label>) : null}
				<div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dfd3ba] pt-4"><button type="button" disabled={!content || !defaults || saving} onClick={() => { if (content && defaults && window.confirm(`Reset ${editor.label.toLowerCase()} to the original website content?`)) { if (section === "date") setContent({ ...content, invitation: { ...content.invitation, dateLabel: defaults.invitation.dateLabel, showDate: defaults.invitation.showDate } }); else setContent(setAtPath(content, section, (defaults as unknown as Record<string, unknown>)[section] as unknown as string)); } }} className="rounded-lg border border-[#dcaaa0] px-3 py-2 text-sm font-semibold text-[#874336] disabled:opacity-50">Reset to default</button><div className="flex gap-2"><button type="button" onClick={cancelSection} disabled={saving} className="px-4 py-2 text-sm">{section === "story" ? "Cancel" : "Back"}</button><button type="button" onClick={save} disabled={saving || !content} className="inline-flex items-center gap-2 rounded-lg bg-[#d4af37] px-4 py-2 text-sm font-semibold text-[#2e261f] disabled:opacity-60"><Save size={16} />{saving ? "Saving..." : "Save"}</button></div></div>
			</div>
		</Modal>
	);
}

function LocationEventFields({ event, label, onChange }: { event: WeddingEvent; label: string; onChange: (eventId: string, patch: Partial<WeddingEvent>) => void }) {
	return <div className="rounded-lg border border-[#d7c39f] bg-[#fffdf9] p-3"><p className="mb-3 text-sm font-semibold text-[#51442a]">{label}</p><div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium text-[#51442a]">Venue name<input value={event.venue_name} onChange={(eventValue) => onChange(event.id, { venue_name: eventValue.target.value })} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label><label className="block text-sm font-medium text-[#51442a]">Date and time<input type="datetime-local" value={toLocalInputValue(event.starts_at)} onChange={(eventValue) => onChange(event.id, { starts_at: fromLocalInputValue(eventValue.target.value) })} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label><label className="block text-sm font-medium text-[#51442a] sm:col-span-2">Address<input value={event.address} onChange={(eventValue) => onChange(event.id, { address: eventValue.target.value })} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label><label className="block text-sm font-medium text-[#51442a] sm:col-span-2">Google Maps URL<input value={event.maps_url} onChange={(eventValue) => onChange(event.id, { maps_url: eventValue.target.value })} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label></div></div>;
}

function Modal({ title, children, onClose, wide = false }: { title: string; children: React.ReactNode; onClose: () => void; wide?: boolean }) { return <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 grid place-items-center bg-[#2f2a27]/50 p-3 sm:p-4"><div className={`max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] min-w-0 overflow-y-auto overscroll-contain [overflow-wrap:anywhere] border border-[#d9c9a7] bg-[#fffdf9] p-4 shadow-2xl sm:max-h-[90dvh] sm:w-full sm:p-6 ${wide ? "max-w-4xl" : "max-w-2xl"}`}><div className="mb-5 flex items-start justify-between gap-4 sm:mb-6"><h2 className="min-w-0 break-words font-display text-xl text-[#3d342d] sm:text-2xl">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center text-xl text-[#74675a]">&times;</button></div>{children}</div></div>; }
function Field({ name, label, type = "text", defaultValue, required = false }: { name: string; label: string; type?: string; defaultValue?: string; required?: boolean }) { return <label className="text-sm font-medium text-[#51442a]">{label}<input name={name} type={type} defaultValue={defaultValue} required={required} min={type === "number" ? 1 : undefined} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label>; }
function nullable(value: FormDataEntryValue | null): string | null { const text = String(value ?? "").trim(); return text || null; }
