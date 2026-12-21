// A refusal the user can act on, printed without a stack. Any other error is a
// defect of the command and keeps its stack.
export class UpdateError extends Error {
  public constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'UpdateError'
  }
}
