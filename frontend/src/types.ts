export interface User {
  id: string;
  name: string;
  phone?: string;
  role: 'client' | 'manager' | 'admin';
  status?: 'active' | 'processing' | 'approved' | 'rejected';
  offer?: CreditOffer | null;
  documents?: DocumentFile[];
}

export interface ManagerInfo {
  id: string;
  login: string;
  name: string;
  role: 'manager' | 'admin';
  createdAt?: string;
}


export interface CreditOffer {
  amount: number;
  rate: number;
  term: number;
  monthlyPayment: number;
  totalPayment: number;
  description?: string;
  validUntil?: string;
}

export interface DocumentFile {
  id: string;
  filename: string;
  originalName: string;
  name?: string;
  size: number;
  mimetype: string;
  type?: string;
  url: string;
  uploadedAt: string;
  uploadedBy?: 'client' | 'manager';
}

export interface Message {
  id: string;
  clientId: string;
  sender: 'client' | 'manager';
  senderName?: string;
  text: string;
  file?: {
    id?: string;
    filename: string;
    originalName: string;
    name?: string;
    url: string;
    mimetype: string;
    type?: string;
    size: number;
  } | null;
  read?: boolean;
  replyTo?: string | null;
  createdAt: string;
  editedAt?: string | null;
  readAt?: string | null;
}

export interface ChatPreview {
  clientId: string;
  clientName: string;
  clientPhone: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  lastMessageSender?: 'client' | 'manager' | null;
  unreadCount: number;
  status: string;
}

export interface WsIncomingMessage {
  type: string;
  payload: Record<string, unknown>;
}

export interface AdminClient {
  id: string;
  name: string;
  phone: string;
  status: string;
  offer: string | null;
  createdAt: string;
  totalMessages: number;
  unreadCount: number;
  assignedManager: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
}

export interface AdminStats {
  totalClients: number;
  totalManagers: number;
  totalMessages: number;
  unreadMessages: number;
  newClientsToday: number;
}
