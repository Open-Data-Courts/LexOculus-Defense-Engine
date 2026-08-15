/**
 * @jest-environment node
 */
import { GET, POST } from '@/app/api/cron/cleanup/route';
import { prisma } from '@/lib/infra/prisma';
import { NextRequest } from 'next/server';

jest.mock('@/lib/infra/prisma', () => ({
    prisma: {
        repoScan: {
            deleteMany: jest.fn(),
        },
        demoRequest: {
            deleteMany: jest.fn(),
        },
        enterpriseInquiry: {
            deleteMany: jest.fn(),
        },
        auditLog: {
            deleteMany: jest.fn(),
        },
    },
}));

describe('GDPR Cleanup Cron API (/api/cron/cleanup)', () => {
    const originalEnv = process.env.CRON_SECRET;

    beforeEach(() => {
        jest.clearAllMocks();
        process.env.CRON_SECRET = 'correct-cron-secret-123';
    });

    afterAll(() => {
        process.env.CRON_SECRET = originalEnv;
    });

    it('should return 401 if unauthorized (missing secret)', async () => {
        const req = new NextRequest('http://localhost:3000/api/cron/cleanup', {
            method: 'GET',
        });
        const res = await GET(req);
        expect(res.status).toBe(401);
    });

    it('should return 401 if wrong secret in x-cron-secret header', async () => {
        const req = new NextRequest('http://localhost:3000/api/cron/cleanup', {
            method: 'GET',
            headers: { 'x-cron-secret': 'wrong-secret' },
        });
        const res = await GET(req);
        expect(res.status).toBe(401);
    });

    it('should successfully execute cleanup with valid x-cron-secret header (GET)', async () => {
        (prisma.repoScan.deleteMany as jest.Mock).mockResolvedValue({ count: 5 });
        (prisma.demoRequest.deleteMany as jest.Mock).mockResolvedValue({ count: 2 });
        (prisma.enterpriseInquiry.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });
        (prisma.auditLog.deleteMany as jest.Mock).mockResolvedValue({ count: 10 });

        const req = new NextRequest('http://localhost:3000/api/cron/cleanup', {
            method: 'GET',
            headers: { 'x-cron-secret': 'correct-cron-secret-123' },
        });

        const res = await GET(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.deleted).toEqual({
            expired_scans: 5,
            demo_requests: 2,
            enterprise_inquiries: 1,
            audit_logs: 10,
        });

        expect(prisma.repoScan.deleteMany).toHaveBeenCalled();
        expect(prisma.demoRequest.deleteMany).toHaveBeenCalled();
        expect(prisma.enterpriseInquiry.deleteMany).toHaveBeenCalled();
        expect(prisma.auditLog.deleteMany).toHaveBeenCalled();
    });

    it('should successfully execute cleanup with Authorization Bearer header (POST)', async () => {
        (prisma.repoScan.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
        (prisma.demoRequest.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
        (prisma.enterpriseInquiry.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
        (prisma.auditLog.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });

        const req = new NextRequest('http://localhost:3000/api/cron/cleanup', {
            method: 'POST',
            headers: { 'Authorization': 'Bearer correct-cron-secret-123' },
        });

        const res = await POST(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.success).toBe(true);
    });
});
