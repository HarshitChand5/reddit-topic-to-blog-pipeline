import { NextRequest, NextResponse } from 'next/server';
import { topicService } from '@/lib/services/topicService';

/**
 * GET /api/topics/history
 * Returns search history (topics with question counts)
 */
export async function GET(request: NextRequest) {
    try {
        const history = await topicService.getSearchHistory();

        return NextResponse.json({
            history,
            count: history.length,
        });
    } catch (error: any) {
        console.error('Error in /api/topics/history:', error);
        return NextResponse.json(
            { error: error.message || 'Internal server error' },
            { status: 500 }
        );
    }
}
