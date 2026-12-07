import { useState } from 'react'
import { Link } from 'react-router-dom'
import LiveGamesCarousel from '../components/LiveGamesCarousel'
import TeamGrid from '../components/Teamgrid'
import { useNflLogos } from '../hooks/useNFLlogos'
import stadiumImage from '../app/assets/sunday-brief-stadium.webp'
import './MatchupEdition.css'

const matchups = [
  { title: 'Bills vs. Dolphins', firstTeam: 'BUF', secondTeam: 'MIA', firstChance: 61 },
  { title: 'Ravens vs. Eagles', firstTeam: 'BAL', secondTeam: 'PHI', firstChance: 54 },
  { title: 'Bills vs. Ravens', firstTeam: 'BUF', secondTeam: 'BAL', firstChance: 46 },
]

function MatchupEdition() {
  const { logos } = useNflLogos()
  const [matchupIndex, setMatchupIndex] = useState(0)
  const { title, firstTeam, secondTeam, firstChance } = matchups[matchupIndex]
  const secondChance = 100 - firstChance

  return (
    <div className="matchup-edition" id="top">
      <header className="matchup-edition__masthead">
        <h1>The Sunday Brief</h1>
        <p>Explore NFL matchups</p>
      </header>

      <div className="matchup-edition__edition">
        <article className="matchup-edition__lead" aria-labelledby="featured-matchup">
          <img className="matchup-edition__stadium" src={stadiumImage} alt="" fetchPriority="high" />
          <div aria-live="polite" aria-atomic="true">
            <p className="matchup-edition__eyebrow">{matchupIndex === 0 ? 'Featured matchup' : 'Selected matchup'}</p>
            <h2 id="featured-matchup">{title}</h2>
            <div className="matchup-edition__chances">
              <span className="sr-only">Win chances</span>
              <span>{firstTeam} {firstChance}%</span>
              <span className="matchup-edition__bar" aria-hidden="true">
                <span style={{ width: `${firstChance}%` }} />
              </span>
              <span>{secondTeam} {secondChance}%</span>
            </div>
          </div>
          <p className="matchup-edition__eyebrow">Illustrative demo data</p>
        </article>

        <aside className="matchup-edition__sidebar" aria-labelledby="matchup-list">
          <h2 id="matchup-list">Explore a matchup</h2>
          <ul>
            {matchups.map((matchup, index) => (
              <li key={matchup.title}>
                <button
                  type="button"
                  aria-pressed={matchupIndex === index}
                  onClick={() => setMatchupIndex(index)}
                >
                  {matchup.title}<span aria-hidden="true">{matchupIndex === index ? '•' : '→'}</span>
                </button>
              </li>
            ))}
          </ul>
          <section className="matchup-edition__live" id="trending" aria-labelledby="live-games">
            <h3 id="live-games">Live games</h3>
            <LiveGamesCarousel />
          </section>
          <div className="matchup-edition__links">
            <Link to="/predictor">Predict a matchup <span aria-hidden="true">→</span></Link>
            <a href="#teams">Browse teams <span aria-hidden="true">↓</span></a>
          </div>
        </aside>
      </div>

      <section className="matchup-edition__teams" id="teams" aria-labelledby="team-directory">
        <h2 id="team-directory">Team directory</h2>
        <TeamGrid logos={logos} />
      </section>
    </div>
  )
}

export default MatchupEdition
