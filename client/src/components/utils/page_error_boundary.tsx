import { Button, Container, Stack } from "@mantine/core";
import { Component, type ReactNode } from "react";

import { ErrorAlert } from "./error_alert";

export function PageErrorFallback() {
  return (
    <Container size="sm" py="xl">
      <Stack align="start">
        <ErrorAlert
          title="Something went wrong"
          message="This page couldn't load. Reload the page to try again."
        />
        <Button onClick={() => window.location.reload()}>Reload page</Button>
      </Stack>
    </Container>
  );
}

export class PageErrorBoundary extends Component<{ children: ReactNode }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? <PageErrorFallback /> : this.props.children;
  }
}
