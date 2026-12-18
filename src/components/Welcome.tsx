type WelcomeProps = {
  error: string | null;
  onChoose: () => void;
};

export function Welcome({ error, onChoose }: WelcomeProps) {
  return (
    <div className="welcome">
      <div className="welcome-card">
        <h1 className="wordmark">Folio</h1>
        <p>
          Choose a folder on your computer. Each page is a folder, and what you
          write is saved as markdown inside it.
        </p>
        {error && (
          <p className="banner" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="primary" onClick={onChoose}>
          Choose folder
        </button>
      </div>
    </div>
  );
}
