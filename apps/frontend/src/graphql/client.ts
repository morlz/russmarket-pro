import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client'
import { timeout } from 'rxjs'

const deadlineLink = new ApolloLink((operation, forward) => forward(operation).pipe(timeout({ first: 15_000 })))

export const apolloClient = new ApolloClient({
  cache: new InMemoryCache(),
  link: ApolloLink.from([deadlineLink, new HttpLink({ uri: '/graphql' })])
})
