import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client'
import { OperationTypeNode } from 'graphql'
import { timeout } from 'rxjs'
import { subscriptionLink } from './subscription-link'

const deadlineLink = new ApolloLink((operation, forward) => forward(operation).pipe(timeout({ first: 15_000 })))
const httpLink = ApolloLink.from([deadlineLink, new HttpLink({ uri: '/graphql' })])

export const apolloClient = new ApolloClient({
  cache: new InMemoryCache(),
  link: ApolloLink.split(
    ({ operationType }) => operationType === OperationTypeNode.SUBSCRIPTION,
    subscriptionLink,
    httpLink
  )
})
