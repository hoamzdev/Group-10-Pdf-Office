export interface WetSignatureMetadata {
  type: "canvas" | "image" | "text";
  data: string; 
  page: number; 
  x: number; 
  y: number; 
  width: number; 
  height: number; 
}

export interface SessionSummary {
  status?: "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  sessionId: string;
  documentName: string;
  createdAt: string;
  participantCount: number;
  signedCount: number;
  participants?: Pick<ParticipantInfo, "id" | "status" | "lastUpdated">[];
  finalized: boolean;
  dueDate?: string;
}

export interface SessionDetail {
  sessionId: string;
  documentName: string;
  ownerEmail: string;
  message: string;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  finalized: boolean;
  participants: ParticipantInfo[];
}

export interface ParticipantInfo {
  id: number;
  userId: number;
  email: string;
  name: string;
  status: "PENDING" | "NOTIFIED" | "VIEWED" | "SIGNED" | "DECLINED";
  lastUpdated: string;
  
  showSignature?: boolean;
  pageNumber?: number;
  reason?: string;
  location?: string;
  showLogo?: boolean;
  
  wetSignatures?: WetSignatureMetadata[];
}

export interface UserSummary {
  userId: number;
  username: string;
  displayName: string;
  teamName: string | null;
  enabled: boolean;
}

export interface SignRequestSummary {
  sessionId: string;
  documentName: string;
  ownerUsername: string;
  createdAt: string;
  dueDate: string;
  myStatus: "PENDING" | "NOTIFIED" | "VIEWED" | "SIGNED" | "DECLINED";
  finalized?: boolean;
  
  accessExpired?: boolean;
  
  closed?: boolean;
}

export interface SignRequestDetail {
  sessionId: string;
  documentName: string;
  ownerUsername: string;
  message: string;
  dueDate: string;
  createdAt: string;
  myStatus: "PENDING" | "NOTIFIED" | "VIEWED" | "SIGNED" | "DECLINED";
  finalized?: boolean;
  canSign?: boolean;
  participants?: SigningParticipantPreview[];
  
  showSignature?: boolean;
  pageNumber?: number;
  reason?: string;
  location?: string;
  showLogo?: boolean;
}

export type SigningParticipantPreview = Pick<
  ParticipantInfo,
  "id" | "name" | "status" | "wetSignatures"
>;
