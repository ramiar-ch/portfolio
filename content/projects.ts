import type { Project } from '../src/content/schema';

// r = cos(4 theta), sampled once so the preview needs neither a canvas nor a network request.
const rose = `                         .+%@%+.
                        :*%- -%*:
                        +@=   =@+
                       :#*.   .*#:
       :*%%#*=:        -%+     +%-        :=*#%%*:
      .*#-.:=*@#=.     -%+     +%-     .=#@*=:.-#*.
       +%=    .=#%+.   -%+     +%-   .+%#=.    =%+
       :*%-      =##=  -%+     +%-  =##=      -%*:
        :*%+.     .=%*::#*.   .*#::*%=.     .+%*:
          =%#-      :*%=+%-   -%+=%*:      -#%=
           :+%*-     .+@+@=   =@+@+.     -*%+:
             :+%#=.    =%##: :##%=    .=#%+:
        ...... .=#%*-.  -%@= =@%-  .-*%#=. ......
 .-+#%%@@%%%%@@%%#*+#%*-.-%#:#%-.-*%#+*#%%@@%%%%@@%%#+-.
+@#+-:.       ..:-=+*#%@@#+%*%+#@@%#*+=-:..       .:-+#@+
@=                     .:=*#@#*=:.                     =@
+@#+-:.       ..:-=+*#%@@#+%*%+#@@%#*+=-:..       .:-+#@+
 .-+#%%@@%%%%@@%%#*+#%*-.-%#:#%-.-*%#+*#%%@@%%%%@@%%#+-.
        ...... .=#%*-.  -%@= =@%-  .-*%#=. ......
             :+%#=.    =%##: :##%=    .=#%+:
           :+%*-     .+@+@=   =@+@+.     -*%+:
          =%#-      :*%=+%-   -%+=%*:      -#%=
        :*%+.     .=%*::#*.   .*#::*%=.     .+%*:
       :*%-      =##=  -%+     +%-  =##=      -%*:
       +%=    .=#%+.   -%+     +%-   .+%#=.    =%+
      .*#-.:=*@#=.     -%+     +%-     .=#@*=:.-#*.
       :*%%#*=:        -%+     +%-        :=*#%%*:
                       :#*.   .*#:
                        +@=   =@+
                        :*%- -%*:
                         .+%@%+.`;

export const projects: Project[] = [
  {
    id: 'ascii-grapher',
    title: 'ASCII Grapher',
    description:
      'Plot and animate equations in text characters. Change r = cos(3\u03b8) to r = cos(4\u03b8) and three petals become eight.',
    tags: ['TypeScript', 'Canvas', 'Vite'],
    repoUrl: 'https://github.com/ramiar-ch/ascii-grapher',
    liveUrl: 'https://ramiar-ch.github.io/ascii-grapher/',
    demo: {
      type: 'iframe',
      src: 'https://ramiar-ch.github.io/ascii-grapher/?embed=1',
      previewAscii: rose,
    },
  },
];
