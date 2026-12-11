//
// Defines the Result type that functions return instead of throwing. It also defines the ok and
// err functions that build one.
//

//
// Holds the value of a step that worked.
//
export interface IOk<T> {
    //
    // Marks the result as a success, so callers can narrow on it.
    //
    ok: true;

    //
    // Holds what the step produced.
    //
    value: T;
}

//
// Holds the error of a step that failed.
//
export interface IErr<E> {
    //
    // Marks the result as a failure, so callers can narrow on it.
    //
    ok: false;

    //
    // Holds what went wrong, as a plain object with a name field.
    //
    error: E;
}

//
// Carries either the value of a step or the reason it failed, so expected failures travel as
// return values that the compiler makes callers check.
//
export type Result<T, E> = IOk<T> | IErr<E>;

//
// Wraps a value in a successful Result.
//
export function ok<T>(value: T): IOk<T> {
    return {
        ok: true,
        value,
    };
}

//
// Wraps an error in a failed Result.
//
export function err<E>(error: E): IErr<E> {
    return {
        ok: false,
        error,
    };
}
