
export type RosterStatus = 'draft' | 'pending_approval' | 'approved' | 'active';
export type ShiftType = 'morning' | 'afternoon' | 'night';
export type AttendanceStatus = 'scheduled' | 'present' | 'late' | 'absent' | 'half_day';
export type EntryStatus = 'scheduled' | 'confirmed' | 'swapped' | 'completed';

export interface Roster {
  id: string; // UUID
  rosterName: string; // "Security Team A - Jan 2024"
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  unitDepartmentId: string;
  departmentId: string;

  approvalStatus: RosterStatus;
  canCorrect?: boolean; canCover?: boolean; canEdit?: boolean; canSubmit?: boolean; canPublish?: boolean; canReturn?: boolean; canDelete?: boolean; canUnpublish?: boolean; canDeletePublished?: boolean;
  returnComment?: string | null; submittedAt?: string | null;
  notes?: string;
}

// ... (existing code)

export interface ShiftDefinition {
  id: string;
  name: string; // "Morning A"
  startTime: string; // "06:00"
  endTime: string; // "14:00"
  unitId?: string;
  organizationId: string;
  color?: string; // Optional UI color
}

export interface RosterEntry {
  id: string;
  staffId: string;
  rosterId: string;
  dutyDate: string; // YYYY-MM-DD

  // Shift config
  shiftDefinitionId?: string;
  shiftDefinition?: ShiftDefinition;

  // Planned
  shift: ShiftType;
  shiftStartTime: string; // "08:00:00"
  shiftEndTime: string; // "16:00:00"
  dutyPosition?: string; // "Gate 1 Supervisor"
  coverFromLocation?: string | null;
  coverDetails?: {reason:string;assignedBy:string;assignedAt:string;stationId:string} | null;
  dutyLocation?: string; // "Terminal 1"
  shiftGroup?: string; // "Team 1", "Group A"

  // Actual (Synced from Attendance Module)
  checkedInAt?: string; // ISO DateTime
  checkedOutAt?: string; // ISO DateTime
  attendanceStatus?: AttendanceStatus;
  lateMinutes: number; // Calculated automatically
  earlyDepartureMinutes: number; // Calculated automatically

  approvalStatus: EntryStatus;
  
  // Populated fields (optional, depending on API response)
  user?: {
    id: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string;
  };
}

export interface ShiftSwapRequest {
  id: string;
  requesterId: string;
  targetUserId: string;
  entryToGiveId: string;
  entryToReceiveId?: string; // Optional for 2-way swap
  reason: string;
  status: 'pending' | 'accepted' | 'rejected' | 'approved';
  createdAt: string;
  
  // Populated
  requester?: { firstName: string; lastName: string };
  targetUser?: { firstName: string; lastName: string };
  entryToGive?: RosterEntry;
  entryToReceive?: RosterEntry;
}

export interface ShiftPattern {
  id: string;
  patternName: string;
  patternType: 'rotating' | 'permanent' | 'custom';
  cycleLengthDays: number;
  shiftSequenceJson: Array<{ day: number; shift: string }>;
}
