import type {
	AcknowledgeDocumentRequest,
	BulkOperationRequest,
	CreateTemplateRequest,
	Document,
	DocumentDirection,
	DocumentListResponse,
	DocumentWorkflowResponse,
	GenerateDocumentRequest,
	InternalBroadcastRequest,
	PreviewTemplateRequest,
	RgmForwardRequest,
	Template,
} from "@/types/document";

export type {
	RgmForwardRequest,
	InternalBroadcastRequest,
	AcknowledgeDocumentRequest,
};

import { api } from "./client";

export type ListDocumentsParams = {
	search?: string;
	page?: number;
	limit?: number;
	direction?: DocumentDirection;
	status?: string;
	documentType?: string;
	scope?: "personal" | "department" | "all";
};

export async function listDocuments(
	params: ListDocumentsParams = {},
): Promise<DocumentListResponse> {
	const res = await api.get("/documents", { params });
	const payload = res?.data as DocumentListResponse;
	return payload;
}

export type RegisterDocumentRequest = {
	organizationId: string;
	/** Optional: leave empty and the server numbers the document. */
	registryNumber?: string;
	/** Who sent it, e.g. "Engr. A. Bello" */
	senderName?: string;
	/** Their organisation, e.g. "NCAA" */
	senderOrganization?: string;
	/** The sender's own reference number on the letter */
	senderReference?: string;
	/** Date written on the letter (YYYY-MM-DD) */
	dateReceived?: string;
	/** By when a reply or action is needed (YYYY-MM-DD) */
	responseDeadline?: string;
	terminalCode?: string;
	direction: DocumentDirection;
	subject: string;
	documentType: string;
	priority?: string;
	file?: File;

	// Routing
	destinationType: "department" | "user" | "position" | "external" | "registry";
	finalDestinationId?: string;
	finalDestinationName?: string;
};

export async function registerDocument(
	input: RegisterDocumentRequest,
): Promise<Document> {
	const formData = new FormData();
	formData.append("organizationId", input.organizationId);
	if (input.registryNumber?.trim())
		formData.append("registryNumber", input.registryNumber.trim());
	const optional = [
		"senderName",
		"senderOrganization",
		"senderReference",
		"dateReceived",
		"responseDeadline",
		"terminalCode",
	] as const;
	for (const key of optional) {
		const v = input[key]?.trim();
		if (v) formData.append(key, v);
	}
	formData.append("direction", input.direction);
	formData.append("subject", input.subject);
	formData.append("documentType", input.documentType);
	if (input.priority) formData.append("priority", input.priority);
	if (input.file) formData.append("file", input.file);

	// Routing
	formData.append("destinationType", input.destinationType);
	if (input.finalDestinationId) {
		formData.append("finalDestinationId", input.finalDestinationId);
		// Legacy support for backend expecting destinationDepartmentId
		if (input.destinationType === "department") {
			formData.append("destinationDepartmentId", input.finalDestinationId);
		}
	}
	if (input.finalDestinationName) {
		formData.append("finalDestinationName", input.finalDestinationName);
	}

	const res = await api.post("/documents/register", formData);
	const payload = (res.data?.data ?? res.data) as Document;
	return payload;
}

export async function getDocumentJourney(
	id: string,
): Promise<import("@/types/document").DocumentJourneyResponse> {
	const res = await api.get(`/documents/${id}/journey`);
	return (res.data?.data ??
		res.data) as import("@/types/document").DocumentJourneyResponse;
}

export type ForwardDocumentRequest = {
	toUserId: string;
	toRole?: string;
	comments?: string;
	/** ISO date-time by which the recipient should act */
	deadline?: string;
};

/** Full details of one document (GET /documents/:id). */
export type DocumentDetails = import("@/types/document").Document & {
	senderName?: string;
	senderOrganization?: string;
	senderReference?: string;
	dateReceived?: string;
	responseDeadline?: string;
	terminalCode?: string;
	createdAt?: string;
	updatedAt?: string;
	currentHolder?: { firstName?: string; lastName?: string } | null;
};

export async function getDocument(id: string): Promise<DocumentDetails> {
	const res = await api.get(`/documents/${id}`);
	return (res.data?.data ?? res.data) as DocumentDetails;
}

export type ReturnDocumentRequest = {
	toRole?: string;
	comments?: string;
};

export type ApproveDocumentRequest = {
	comments?: string;
};

export type RejectDocumentRequest = {
	comments?: string;
};

export async function forwardDocument(
	id: string,
	input: ForwardDocumentRequest,
): Promise<Document> {
	const res = await api.post(`/documents/${id}/forward`, input);
	const payload = (res.data?.data ?? res.data) as Document;
	return payload;
}

export async function returnDocument(
	id: string,
	input: ReturnDocumentRequest,
): Promise<Document> {
	const res = await api.post(`/documents/${id}/return`, input);
	const payload = (res.data?.data ?? res.data) as Document;
	return payload;
}

export async function approveDocument(
	id: string,
	input: ApproveDocumentRequest,
): Promise<Document> {
	const res = await api.post(`/documents/${id}/approve`, input);
	const payload = (res.data?.data ?? res.data) as Document;
	return payload;
}

export async function rejectDocument(
	id: string,
	input: RejectDocumentRequest,
): Promise<Document> {
	const res = await api.post(`/documents/${id}/reject`, input);
	const payload = (res.data?.data ?? res.data) as Document;
	return payload;
}

export async function getDocumentWorkflow(
	id: string,
): Promise<DocumentWorkflowResponse> {
	const res = await api.get(`/documents/${id}/workflow`);
	const payload = (res.data?.data ?? res.data) as DocumentWorkflowResponse;
	return payload;
}

// --- Phase 2: RGM & Registry Enhancements ---

export async function rgmForwardDocument(
	id: string,
	input: RgmForwardRequest,
): Promise<Document> {
	const res = await api.post(`/documents/${id}/rgm-forward`, input);
	return (res.data?.data ?? res.data) as Document;
}

export async function dispatchToHod(
	id: string,
	input: { comments?: string },
): Promise<Document> {
	const res = await api.post(`/documents/${id}/dispatch`, input);
	return (res.data?.data ?? res.data) as Document;
}

export async function internalBroadcast(
	input: InternalBroadcastRequest,
): Promise<Document> {
	const formData = new FormData();
	formData.append("subject", input.subject);
	formData.append("priority", input.priority);
	formData.append("content", input.content);

	input.targetDepartmentIds.forEach((id) => {
		formData.append("targetDepartmentIds[]", id);
	});

	if (input.deadline) formData.append("deadline", input.deadline);
	if (input.file) formData.append("file", input.file);
	if (input.fileUrl) formData.append("fileUrl", input.fileUrl);

	const res = await api.post(`/documents/internal-broadcast`, formData);
	return (res.data?.data ?? res.data) as Document;
}

export async function acknowledgeDocument(
	id: string,
	input: AcknowledgeDocumentRequest,
): Promise<Document> {
	const res = await api.post(`/documents/${id}/acknowledge`, input);
	return (res.data?.data ?? res.data) as Document;
}

// Templates

export async function listTemplates(params?: {
	categoryId?: string;
	templateType?: string;
}): Promise<Template[]> {
	const res = await api.get("/templates", { params });
	return res.data;
}

export async function createTemplate(
	input: CreateTemplateRequest,
): Promise<Template> {
	const res = await api.post("/templates", input);
	return res.data;
}

export async function previewTemplate(
	id: string,
	input: PreviewTemplateRequest,
): Promise<void> {
	await api.post(`/templates/${id}/preview`, input);
}

export async function generateDocument(
	input: GenerateDocumentRequest,
): Promise<void> {
	await api.post("/templates/generate", input);
}

export async function listGeneratedDocuments(params?: {
	forUserId?: string;
	templateId?: string;
}): Promise<any> {
	const res = await api.get("/templates/documents", { params });
	return res.data;
}

export async function createBulkOperation(
	input: BulkOperationRequest,
): Promise<void> {
	await api.post("/templates/bulk", input);
}

// ---------------------------------------------------------------------------
// Memo through my HOD: an officer writes to another department; their own HOD reads it first
// and sends it on to that department's HOD, or returns it. The server resolves both HODs.

export type MemoThroughHodInput = {
	/** A department (its HOD receives it) ... */
	toDepartmentId?: string;
	/** ... or a position such as the RGM's office. */
	toPositionId?: string;
	subject: string;
	content: string;
	file?: File;
};

export async function sendMemoThroughHod(
	input: MemoThroughHodInput,
): Promise<Document> {
	const form = new FormData();
	if (input.toDepartmentId) form.append("toDepartmentId", input.toDepartmentId);
	if (input.toPositionId) form.append("toPositionId", input.toPositionId);
	form.append("subject", input.subject.trim());
	form.append("content", input.content.trim());
	if (input.file) form.append("file", input.file);
	const res = await api.post("/documents/memos", form);
	return (res.data?.data ?? res.data) as Document;
}

/** The sender's HOD sends the memo on to the receiving department's HOD. */
export async function hodSendMemoOn(
	id: string,
	comments?: string,
	attachmentIds?: string[],
): Promise<Document> {
	const res = await api.post(`/documents/${id}/hod-approve`, {
		comments,
		...(attachmentIds?.length ? { attachmentIds } : {}),
	});
	return (res.data?.data ?? res.data) as Document;
}

/** The sender's HOD returns the memo to the sender with a reason. */
export async function hodReturnMemo(
	id: string,
	comments: string,
	attachmentIds?: string[],
): Promise<Document> {
	const res = await api.post(`/documents/${id}/hod-return`, {
		comments,
		...(attachmentIds?.length ? { attachmentIds } : {}),
	});
	return (res.data?.data ?? res.data) as Document;
}

/** The RGM sends a document on to one or more departments (their HODs), with a minute and files. */
export async function rgmSendToDepartments(
	id: string,
	input: {
		departmentIds: string[];
		comments?: string;
		attachmentIds?: string[];
	},
): Promise<void> {
	// A file can belong to one minute only (the server refuses it a second time), so the files
	// travel with the first department's minute; everyone the item reaches can open them.
	for (const [i, targetDeptId] of input.departmentIds.entries())
		await api.post(`/documents/${id}/rgm-forward`, {
			targetDeptId,
			comments: input.comments,
			...(i === 0 && input.attachmentIds?.length
				? { attachmentIds: input.attachmentIds }
				: {}),
		});
}
