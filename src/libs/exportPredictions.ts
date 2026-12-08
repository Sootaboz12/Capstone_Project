import type { Prediction } from '../pages/Predictions'


export function exportPredictions(predictions: Prediction[]) {

    if (predictions.length === 0) return


    // Flatten the nested JSON objects into CSV columns

    const rows = predictions.map(prediction => ({

        id: prediction.id,
        prediction_type: prediction.prediction_type,
        home_team: prediction.home_team,
        away_team: prediction.away_team,
        game_id: prediction.game_id,
        created_at: prediction.created_at,

        ...prediction.game_state,

        run_wp: prediction.play_predictions.run,
        pass_wp: prediction.play_predictions.pass,
        punt_wp: prediction.play_predictions.punt,
        field_goal_wp: prediction.play_predictions.field_goal

    }))


    // Collect the CSV column names

    const headers = [
        ...new Set(rows.flatMap(row => Object.keys(row)))
    ]


    // Properly format values for CSV

    function escapeCSV(value: unknown): string {

        if (value === null || value === undefined) {
            return ''
        }

        let text = String(value)

        // Prevent spreadsheet formula injection

        if (
            typeof value === 'string' &&
            /^\s*[=+\-@]/.test(text)
        ) {
            text = "'" + text
        }

        return `"${text.replaceAll('"', '""')}"`
    }


    // Construct the CSV content

    const csv = [

        headers.map(escapeCSV).join(','),

        ...rows.map(row =>
            headers.map(header =>
                escapeCSV(
                    (row as Record<string, unknown>)[header]
                )
            ).join(',')
        )

    ].join('\r\n')


    // Create a file in browser memory

    const blob = new Blob(
        ['\uFEFF', csv],
        { type: 'text/csv;charset=utf-8;' }
    )


    // Create a temporary download URL

    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')

    link.href = url

    link.download =
        `predictions_${new Date().toISOString().slice(0, 10)}.csv`


    // Trigger the download

    document.body.appendChild(link)

    link.click()

    link.remove()


    // Release the temporary URL

    setTimeout(() => URL.revokeObjectURL(url), 1000)
}