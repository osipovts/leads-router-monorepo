import { Layer, Module } from './enums';

export interface SerializedException {
  layer: Layer;
  module: Module;
  error: string;
  message: string;
  details?: Record<string, unknown>;
}

export abstract class Exception extends Error implements SerializedException {
  public abstract readonly module: Module;
  public abstract readonly layer: Layer;
  public readonly details?: Record<string, unknown>;

  public get error(): string {
    return this.constructor.name;
  }

  public abstract override get message(): string;

  constructor() {
    super();
    Object.setPrototypeOf(this, new.target.prototype);
  }

  public toJSON(): SerializedException {
    return {
      layer: this.layer,
      module: this.module,
      error: this.error,
      message: this.message,
      ...(this.details && { details: this.details }),
    };
  }

  public toString(): string {
    return `[${this.module} ${this.layer}] ${this.error}: ${this.message}`;
  }

  static toJSON(exception: unknown): SerializedException {
    return exception instanceof Exception
      ? exception.toJSON()
      : {
          layer: Layer.UNKNOWN,
          module: Module.UNKNOWN,
          error: exception instanceof Error ? exception.name : 'InternalServerError',
          message: exception instanceof Error ? exception.message : String(exception),
        };
  }
}

export abstract class DomainException extends Exception {
  public abstract readonly module: Module;
  public readonly layer = Layer.DOMAIN;
}

export abstract class ApplicationException extends Exception {
  public abstract readonly module: Module;
  public readonly layer = Layer.APPLICATION;
}

export abstract class InfrastructureException extends Exception {
  public abstract readonly module: Module;
  public readonly layer = Layer.INFRASTRUCTURE;
}
