export function formatDateTime(timestamp: number,
    timeZone: string = "Asia/Jakarta",
) {
    const dateString = new Intl.DateTimeFormat("sv-SE", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    }).format(new Date(timestamp * 1000));
    return {
        date: dateString.split(" ")[0],
        datetime: dateString
    }
}