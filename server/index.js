import express from 'express'
import cors from 'cors'
import { PORT } from './config.js'
import * as config from './config.js'
import campaignsRouter from './routes/campaigns.js'
import analyzeRouter from './routes/analyze.js'
import videoRouter from './routes/video.js'

const app = express()

app.use(cors())
app.use(express.json())

app.use((req, res, next) => {
  if (!config.ENABLED) return res.status(503).json({ error: 'Maintenance mode' })
  next()
})

app.use('/api/campaigns', campaignsRouter)
app.use('/api/analyze', analyzeRouter)
app.use('/api/video', videoRouter)

app.listen(PORT, () => {
  console.log(`PrePost server running on http://localhost:${PORT}`)
})
