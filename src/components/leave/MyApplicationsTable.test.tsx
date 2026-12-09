// @vitest-environment jsdom
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MyApplicationsTable } from './MyApplicationsTable';
import { getMyApplications } from '@/api/leave';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/api/client', () => ({ api: { get } }));
afterEach(cleanup);

describe('employee leave decision details', () => {
  it.each(['supervisor', 'hod', 'hr'])('shows the reason recorded by the rejecting %s', async (level) => {
    get.mockResolvedValue({ data: { data: [{
      id: 'leave-1', leaveType: 'annual', startDate: '2026-12-14', endDate: '2026-12-14',
      totalDays: 1, reason: 'Planned annual leave', status: 'rejected', createdAt: '2026-12-09T09:00:00Z',
      [`${level}Approved`]: false, [`${level}Comments`]: 'No shift cover is available',
    }] } });
    const applications = await getMyApplications();
    render(<QueryClientProvider client={new QueryClient()}><MyApplicationsTable applications={applications} /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: /^View leave request/ }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(screen.getByText('No shift cover is available')).toBeTruthy();
    expect(screen.getByText('Planned annual leave')).toBeTruthy();
  });
});
