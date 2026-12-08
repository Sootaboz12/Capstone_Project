import { Link } from 'react-router-dom'

function Footer({ isReplay = false }: { isReplay?: boolean }) {
  return (
    <footer className="footer">
      <div className="footer__row">
        <span className="footer__brand">
          The Spread<span>.</span>
        </span>
        {isReplay ? (
          <>
            <p className="footer__fine">Model win probabilities · NFL play-by-play from nflverse</p>
            <p className="brief-footer-units">pp = percentage points</p>
          </>
        ) : (
          <nav>
            <Link to="/">Home</Link>
            <Link to="/predictor">Predictor</Link>
            <Link to="/standings">Standings</Link>
            <Link to="/about">About</Link>
          </nav>
        )}
      </div>
      {!isReplay && (
        <p className="footer__fine">
          Placeholder framework — statistics and predictions shown are mock
          data for demonstration only, not real sportsbook odds.
        </p>
      )}
    </footer>
  )
}

export default Footer
