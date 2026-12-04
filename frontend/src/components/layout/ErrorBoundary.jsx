import { Component } from 'react'
import Button from '../ui/Button'
import PageContainer from './PageContainer'

// Wraps only the page, so the navbar survives a crash. A class because React offers error
// boundaries no other way. Event handler and fetch errors don't reach it.
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Page crashed while rendering:', error, info?.componentStack)
  }

  reset = () => this.setState({ error: null })

  render() {
    if (!this.state.error) return this.props.children

    return (
      <PageContainer size="narrow">
        <div role="alert" className="mx-auto mt-12 max-w-md text-center">
          <h2 className="text-xl font-semibold text-ink">Something went wrong on this page.</h2>
          <p className="mt-2 text-sm text-ink-subtle">
            The rest of the app still works. You can try this page again, or pick another one
            from the menu.
          </p>
          <Button variant="primary" className="mt-6" onClick={this.reset}>
            Try again
          </Button>
        </div>
      </PageContainer>
    )
  }
}
