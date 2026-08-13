"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, MessageCircle, Music2, Pencil, Plus, Trash2, Users } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { storagePublicUrl } from "@/lib/supabase/storage";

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
	phone: string | null;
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
					<button
						type="button"
						onClick={handleSignOut}
						disabled={isSigningOut}
						className="self-start rounded-xl border border-[#b89d60] bg-[#fffdf9] px-4 py-2.5 text-sm font-semibold text-[#51442a] transition hover:bg-[#f2e8d5] disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
					>
						{isSigningOut ? "Signing out..." : "Sign out"}
					</button>
					<button
						type="button"
						onClick={() => setIsEditingMusic(true)}
						className="inline-flex items-center gap-2 self-start rounded-xl border border-[#b89d60] bg-[#fffdf9] px-4 py-2.5 text-sm font-semibold text-[#51442a] transition hover:bg-[#f2e8d5] sm:self-auto"
					>
						<Music2 size={16} /> Edit Music
					</button>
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

					<div className="mt-6 grid gap-3 md:grid-cols-[1fr_auto]">
						<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search guests by name" className="rounded-lg border border-[#d7c39f] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#b89d60]" />
						<select value={filter} onChange={(event) => setFilter(event.target.value as Filter)} className="rounded-lg border border-[#d7c39f] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#b89d60]">
							<option value="all">All RSVP statuses</option><option value="yes">Coming</option><option value="no">Not coming</option><option value="pending">No response</option>
						</select>
					</div>

					{error ? <p className="mt-4 rounded-lg bg-[#fdf1ee] px-3 py-2 text-sm text-[#874336]">{error}</p> : null}
					{notice ? <p className="mt-4 rounded-lg bg-[#eef6ed] px-3 py-2 text-sm text-[#35633a]">{notice}</p> : null}

					<div className="mt-5 overflow-x-auto">
						<table className="w-full min-w-[780px] text-left text-sm">
							<thead className="border-y border-[#dfd3ba] text-xs uppercase tracking-wide text-[#74675a]"><tr><th className="px-3 py-3 font-semibold">Guest</th><th className="px-3 py-3 font-semibold">Invited by</th><th className="px-3 py-3 font-semibold">RSVP</th><th className="px-3 py-3 font-semibold">Maximum</th><th className="px-3 py-3 font-semibold">Attending</th><th className="px-3 py-3 font-semibold">Invitation</th><th className="px-3 py-3 font-semibold"><span className="sr-only">Actions</span></th></tr></thead>
							<tbody>
								{isLoading ? <tr><td colSpan={7} className="px-3 py-8 text-center text-[#74675a]">Loading guests...</td></tr> : null}
								{!isLoading && visibleEntries.length === 0 ? <tr><td colSpan={7} className="px-3 py-8 text-center text-[#74675a]">No invitations match this view.</td></tr> : null}
								{visibleEntries.map((entry) => <GuestRow key={entry.member_id ?? entry.id} entry={entry} onCopy={copyInvitationLink} onWhatsApp={shareInvitationViaWhatsApp} onEdit={setEditing} onDelete={deleteGuest} />)}
							</tbody>
						</table>
					</div>
				</section>

				<section className="mt-8 border border-[#d9c9a7] bg-[#fffdf9]/90 p-5 shadow-[0_16px_36px_rgba(79,62,35,0.08)] sm:p-7">
					<div>
						<h2 className="font-display text-2xl text-[#3d342d]">RSVP messages</h2>
						<p className="mt-1 text-sm text-[#62594f]">Messages submitted with each invitation RSVP.</p>
					</div>

					<div className="mt-5 overflow-x-auto">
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
				</section>
			</div>

			{isAdding ? <GuestForm kind={addKind} weddingId={weddingId} onClose={() => setIsAdding(false)} onSaved={async () => { setIsAdding(false); setNotice("Invitation saved."); await loadDashboard(); }} onError={setError} /> : null}
			{editing ? <EditGuestForm entry={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); setNotice("Invitation updated."); await loadDashboard(); }} onError={setError} /> : null}
			{isEditingMusic ? <MusicForm onClose={() => setIsEditingMusic(false)} onSaved={(message) => { setIsEditingMusic(false); setNotice(message); }} /> : null}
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
	return <tr className="border-b border-[#eee6d7]"><td className="px-3 py-4 font-medium text-[#3d342d]"><div>{entry.display_name}</div>{entry.group ? <div className="mt-1 text-xs font-normal text-[#74675a]">Group: {entry.group.label}</div> : null}</td><td className="px-3 py-4 capitalize">{entry.invited_by}</td><td className="px-3 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[status]}`}>{statusLabel(status)}</span></td><td className="px-3 py-4">{entry.max_guests}</td><td className="px-3 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[status]}`}>{attendanceLabel(status)}</span></td><td className="px-3 py-4"><span className="block max-w-36 truncate font-mono text-xs">/invite/{entry.invite_slug}</span></td><td className="px-3 py-4"><div className="flex justify-end gap-1"><IconButton label="Copy invitation link" onClick={() => onCopy(entry.invite_slug)}><Copy size={16} /></IconButton><button type="button" aria-label="Share invitation via WhatsApp" title="Share invitation via WhatsApp" onClick={() => onWhatsApp(entry.invite_slug)} className="inline-flex h-8 items-center gap-1 rounded-md border border-[#9fbd95] px-2 text-xs font-semibold text-[#35633a] hover:bg-[#e3f1df]"><MessageCircle size={15} /> WhatsApp</button><IconButton label="Edit invitation" onClick={() => onEdit(entry)}><Pencil size={16} /></IconButton><IconButton label="Delete invitation" onClick={() => onDelete(entry)} destructive><Trash2 size={16} /></IconButton></div></td></tr>;
}

function RsvpMessageRow({ message }: { message: RsvpMessage }) {
	const statusColors = { yes: "bg-[#e3f1df] text-[#35633a]", no: "bg-[#f9e4df] text-[#874336]" };
	return <tr className="border-b border-[#eee6d7] align-top"><td className="px-3 py-4 font-medium text-[#3d342d]">{message.display_name}</td><td className="px-3 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[message.status]}`}>{attendanceLabel(message.status)}</span></td><td className="px-3 py-4 whitespace-pre-wrap break-words leading-6 text-[#51442a]">{message.message}</td></tr>;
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
		const payload = { wedding_id: weddingId, display_name: String(form.get("display_name")), label: String(form.get("display_name")), guest_name: nullable(form.get("guest_name")), family_name: nullable(form.get("family_name")), phone: nullable(form.get("phone")), max_guests: Number(form.get("max_guests")), invited_by: form.get("invited_by"), invite_slug: inviteSlug || null, members, rsvp_mode: "group" };
		setSaving(true); onError("");
		try { const response = await fetch(kind === "group" ? "/api/admin/groups" : "/api/admin/guests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }); if (!response.ok) { const responseBody = await response.json().catch(() => null) as { error?: string; details?: string; hint?: string; code?: string } | null; console.error("Failed to save invitation:", { status: response.status, message: responseBody?.error, details: responseBody?.details, hint: responseBody?.hint, code: responseBody?.code }); throw new Error(responseBody?.error || "Unable to save invitation."); } await onSaved(); } catch (submitError) { console.error("Failed to save invitation:", submitError); onError(submitError instanceof Error ? submitError.message : "Unable to save invitation."); } finally { setSaving(false); }
	}
	return <Modal title={kind === "group" ? "Create group invitation" : "Add guest"} onClose={onClose}><form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2"><Field name="display_name" label={kind === "group" ? "Family or group name" : "Display name"} required /><Field name="guest_name" label="Guest name" /><Field name="family_name" label="Family name" /><Field name="phone" label="Phone" type="tel" /><Field name="max_guests" label="Maximum guests" type="number" defaultValue="1" required /><label className="text-sm font-medium text-[#51442a]">Invited by<select name="invited_by" defaultValue="bride" className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2"><option value="bride">Bride</option><option value="groom">Groom</option></select></label><Field name="invite_slug" label="Invitation slug" required />{kind === "group" ? <label className="sm:col-span-2 text-sm font-medium text-[#51442a]">Group members, one per line<textarea name="members" required rows={5} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label> : null}<div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={onClose} className="px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-lg bg-[#d4af37] px-4 py-2 text-sm font-semibold">{saving ? "Saving..." : "Save invitation"}</button></div></form></Modal>;
}

function EditGuestForm({ entry, onClose, onSaved, onError }: { entry: GuestEntry; onClose: () => void; onSaved: () => Promise<void>; onError: (message: string) => void }) {
	const [saving, setSaving] = useState(false);
	async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); const inviteSlug = String(form.get("invite_slug") ?? "").trim(); if (!inviteSlug) { onError("Invitation slug is required."); return; } setSaving(true); onError(""); try { const guestPayload = { display_name: String(form.get("display_name")), guest_name: nullable(form.get("guest_name")), family_name: nullable(form.get("family_name")), phone: nullable(form.get("phone")), max_guests: Number(form.get("max_guests")), invited_by: form.get("invited_by"), ...(entry.group ? {} : { invite_slug: inviteSlug }) }; const guestResponse = await fetch(`/api/admin/guests/${entry.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(guestPayload) }); if (!guestResponse.ok) { const responseBody = await guestResponse.json().catch(() => null) as { error?: string } | null; throw new Error(responseBody?.error || "Unable to update invitation."); } if (entry.group) { const members = String(form.get("members") ?? "").split("\n").map((member) => member.trim()).filter(Boolean); const groupResponse = await fetch(`/api/admin/groups/${entry.group.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label: String(form.get("display_name")), members, invite_slug: inviteSlug }) }); if (!groupResponse.ok) { const responseBody = await groupResponse.json().catch(() => null) as { error?: string } | null; throw new Error(responseBody?.error || "Invitation updated, but group members could not be saved."); } } await onSaved(); } catch (submitError) { onError(submitError instanceof Error ? submitError.message : "Unable to update invitation."); } finally { setSaving(false); } }
	return <Modal title={`Edit ${entry.group?.label ?? entry.display_name}`} onClose={onClose}><form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2"><Field name="display_name" label="Display name" defaultValue={entry.group?.label ?? entry.display_name} required /><Field name="guest_name" label="Guest name" defaultValue={entry.guest_name ?? ""} /><Field name="family_name" label="Family name" defaultValue={entry.family_name ?? ""} /><Field name="phone" label="Phone" defaultValue={entry.phone ?? ""} /><Field name="max_guests" label="Maximum guests" type="number" defaultValue={String(entry.max_guests)} required /><label className="text-sm font-medium text-[#51442a]">Invited by<select name="invited_by" defaultValue={entry.invited_by} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2"><option value="bride">Bride</option><option value="groom">Groom</option></select></label><Field name="invite_slug" label="Invitation slug" defaultValue={entry.invite_slug} required />{entry.group ? <label className="sm:col-span-2 text-sm font-medium text-[#51442a]">Group members, one per line<textarea name="members" required rows={5} defaultValue={entry.group.members.map((member) => member.full_name).join("\n")} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label> : null}<div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={onClose} className="px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-lg bg-[#d4af37] px-4 py-2 text-sm font-semibold">{saving ? "Saving..." : "Save changes"}</button></div></form></Modal>;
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

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) { return <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 grid place-items-center bg-[#2f2a27]/50 p-4"><div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto border border-[#d9c9a7] bg-[#fffdf9] p-6 shadow-2xl"><div className="mb-6 flex items-center justify-between"><h2 className="font-display text-2xl text-[#3d342d]">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="text-xl text-[#74675a]">&times;</button></div>{children}</div></div>; }
function Field({ name, label, type = "text", defaultValue, required = false }: { name: string; label: string; type?: string; defaultValue?: string; required?: boolean }) { return <label className="text-sm font-medium text-[#51442a]">{label}<input name={name} type={type} defaultValue={defaultValue} required={required} min={type === "number" ? 1 : undefined} className="mt-1 w-full rounded-lg border border-[#d7c39f] px-3 py-2" /></label>; }
function nullable(value: FormDataEntryValue | null): string | null { const text = String(value ?? "").trim(); return text || null; }
