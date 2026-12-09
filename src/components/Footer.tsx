function Footer({ variant }: { variant: 'default' | 'film' }) {
  return (
    <footer className="footer">
      {variant !== 'default' ? (
        <>
          <p className="footer__fine">Model win probabilities · NFL play-by-play from nflverse</p>
          <p className="footer__fine">pp = percentage points</p>
        </>
      ) : (
        <>
          <div className="footer__row">
            <span className="footer__brand">NextPlay NFL<span aria-hidden="true">.</span></span>
          </div>
          <p className="footer__fine">Past game replay uses NFL play-by-play data from nflverse.</p>
        </>
      )}
    </footer>
  )
}

export default Footer
