import { z } from 'zod'
import { createFileRoute, Navigate } from '@tanstack/react-router'

const searchSchema = z.object({
  redirect: z.string().optional(),
})

export const Route = createFileRoute('/(auth)/sign-in')({
  component: () => <Navigate to='/clerk/sign-in' replace />,
  validateSearch: searchSchema,
})
