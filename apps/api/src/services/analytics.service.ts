import { Prisma } from "../generated/prisma/client.js"
import { prisma } from "../lib/prisma.js"

const DAY_MS = 24 * 60 * 60 * 1000

type BreakdownColumn = 'referrer' | 'browser' | 'deviceType' | 'os'

export const getAnalyticsSummary = async (urlId: string) => {
    // COUNT(DISTINCT) runs in Postgres; groupBy would load every visitor hash into memory
    const [totalClicks, [{ uniqueVisitors }]] = await Promise.all([
        prisma.click.count({ where: { urlId } }),
        prisma.$queryRaw<{ uniqueVisitors: number }[]>`
            SELECT COUNT(DISTINCT "ipHash")::int AS "uniqueVisitors"
            FROM "Click" WHERE "urlId" = ${urlId}
        `,
    ])

    return { totalClicks, uniqueVisitors }
}

export const getAnalyticsDetail = async (urlId: string, days: number) => {
    // Start of the UTC day, `days - 1` days ago, so the range covers exactly `days` calendar days
    const today = new Date(new Date().toISOString().slice(0, 10))
    const since = new Date(today.getTime() - (days - 1) * DAY_MS)

    // Column names can't be query parameters; BreakdownColumn restricts them to known literals
    const breakdown = (column: BreakdownColumn) => {
        const col = Prisma.raw(`"${column}"`)
        return prisma.$queryRaw<{ name: string; count: number }[]>`
            SELECT ${col} AS name, COUNT(*)::int AS count
            FROM "Click"
            WHERE "urlId" = ${urlId} AND "clickedAt" >= ${since} AND ${col} IS NOT NULL
            GROUP BY ${col}
            ORDER BY count DESC
            LIMIT 10
        `
    }

    const [dailyRows, referrers, browsers, devices, operatingSystems] = await Promise.all([
        prisma.$queryRaw<{ date: string; clicks: number }[]>`
            SELECT to_char("clickedAt", 'YYYY-MM-DD') AS date, COUNT(*)::int AS clicks
            FROM "Click"
            WHERE "urlId" = ${urlId} AND "clickedAt" >= ${since}
            GROUP BY date
        `,
        breakdown('referrer'),
        breakdown('browser'),
        breakdown('deviceType'),
        breakdown('os'),
    ])

    // Fill days with no clicks with 0 so charts get a continuous series
    const clicksByDate = new Map(dailyRows.map(row => [row.date, row.clicks]))
    const clicksByDay = Array.from({ length: days }, (_, i) => {
        const date = new Date(since.getTime() + i * DAY_MS).toISOString().slice(0, 10)
        return { date, clicks: clicksByDate.get(date) ?? 0 }
    })

    return {
        days,
        totalClicks: clicksByDay.reduce((sum, day) => sum + day.clicks, 0),
        clicksByDay,
        referrers,
        browsers,
        devices,
        operatingSystems,
    }
}
