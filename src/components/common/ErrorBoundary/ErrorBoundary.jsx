import { Component } from 'react';
import { AlertOctagon, Home, RefreshCw } from 'lucide-react';
import Button from '../Button';
import { ENV } from '@/config/env';
import { ROUTES } from '@/constants/routes';
import { reloadOnceForChunkError } from '@/utils/chunkReload';
import styles from './ErrorBoundary.module.css';

/**
 * Catches render errors in its subtree and shows a recoverable fallback.
 * Pass `resetKey` (e.g. the current pathname) to reset automatically on navigation.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    if (reloadOnceForChunkError(error)) return;
    // Hook a monitoring service (Sentry, Datadog, ...) in here. Never log patient data.
    if (!ENV.isProduction) console.error('[ErrorBoundary]', error, info?.componentStack);
    this.props.onError?.(error, info);
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.handleReset();
    }
  }

  handleReset() {
    this.setState({ hasError: false });
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <div className={styles.wrapper} role="alert">
        <span className={styles.icon} aria-hidden="true">
          <AlertOctagon size={30} />
        </span>
        <h1 className={styles.title}>Something went wrong.</h1>
        <p className={styles.message}>We couldn&apos;t load this page.</p>
        <div className={styles.actions}>
          <Button icon={RefreshCw} onClick={this.handleReset}>
            Try Again
          </Button>
          <Button
            variant="outline"
            icon={Home}
            onClick={() => {
              window.location.assign(ROUTES.ROOT);
            }}
          >
            Go to Dashboard
          </Button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
