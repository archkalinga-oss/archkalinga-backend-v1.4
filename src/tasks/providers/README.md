# Custom task providers

Use this folder for genuine custom Nest bindings (`useFactory`, `useClass`, `useExisting` or `useValue`) and their injection tokens. Put the provider contract in interfaces/ and its implementation in services/.

Tasks currently needs no custom binding: TasksModule registers ordinary concrete service classes and Storage directly. Keep those classes in services/. Do not introduce a token, factory or forwarding wrapper just to populate this folder. Tests can override Database and Storage through normal Nest testing APIs.
